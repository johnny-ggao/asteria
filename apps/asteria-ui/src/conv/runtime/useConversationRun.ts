/**
 * useConversationRun.ts
 *
 * SSE consumer hook — owns run state; view components remain pure.
 *
 * Data flow:
 *   send(message) → workflowsApi.create → sseStream → parseRunEventFrame
 *   → accumulate events → partsToTurnProps → expose { turn, status, send, abort }
 *
 * Mirrors the reducer shape in apps/desktop-ui/src/hooks/useRunStream.ts.
 * On transient SSE error: reconnects with Last-Event-ID (resume semantics).
 * On unmount: AbortController.abort() cleans up the stream.
 *
 * PATTERN: useRunStream.ts (desktop-ui) — shape mirrored, NOT imported.
 */

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { sseStream } from "../../runtime/sse";
import { workflowsApi, workflowEventsUrl } from "../../api/workflows";
import { classifyTerminal, parseRunEventFrame } from "./normalizeRunEvents";
import { partsToTurnProps, type TurnProps } from "./partsToTurnProps";
import type { ApiClient } from "../../runtime/apiClient";
import type { RunEvent } from "./normalizeRunEvents";

// ─── Hook-level run status ────────────────────────────────────────────────────

export type RunStatus =
  | "idle"
  | "connecting"
  | "streaming"
  | "reconnecting"
  | "done"
  | "error"
  | "aborted";

function isTerminal(status: RunStatus): boolean {
  return status === "done" || status === "error" || status === "aborted";
}

// ─── Reducer state ────────────────────────────────────────────────────────────

interface RunState {
  /** External run lifecycle status */
  status: RunStatus;
  /** Accumulated events from the SSE stream */
  events: RunEvent[];
  /** Last SSE event ID (for reconnect resume) */
  lastEventId: string | undefined;
  /** Set of processed event keys to ensure idempotency */
  seenKeys: Set<string>;
  /** Reason for terminal failure if any */
  terminalReason?: "no-model";
}

type RunAction =
  | { type: "connecting" }
  | { type: "streaming" }
  | { type: "event"; event: RunEvent; eventId: string | undefined }
  | { type: "terminal"; status: RunStatus; reason?: "no-model" }
  | { type: "reconnect"; lastEventId: string | undefined }
  | { type: "abort" }
  | { type: "reset" };

const INITIAL_STATE: RunState = {
  status: "idle",
  events: [],
  lastEventId: undefined,
  seenKeys: new Set(),
  terminalReason: undefined,
};

export function runReducer(state: RunState, action: RunAction): RunState {
  const result: RunState = (() => {
    switch (action.type) {
      case "connecting":
        return isTerminal(state.status) ? state : { ...state, status: "connecting" };

      case "streaming":
        return isTerminal(state.status) ? state : { ...state, status: "streaming" };

      case "event": {
        if (isTerminal(state.status)) {return state;}
        // ADR-0014 D2 batch 4: buffered token deltas carry an in-memory buffer seq
        // (from 0), independent of the SQLite structured seq (also from 0). Dedup
        // them in a `delta:` namespace so a structured `seq:0` never swallows the
        // first delta, and a reconnect's full-snapshot delta replay stays idempotent.
        const isBufferedDelta =
          action.event.type === "workflow.sdk.text_delta" ||
          action.event.type === "reasoning.delta";
        const key = isBufferedDelta
          ? `delta:${action.event.seq}`
          : typeof action.event.seq === "number"
            ? `seq:${action.event.seq}`
            : `id:${action.eventId ?? ""}`;

        if (state.seenKeys.has(key)) {
          return state;
        }

        const seenKeys = new Set([...state.seenKeys, key]);
        const events = [...state.events, action.event];
        const lastEventId = action.eventId ?? state.lastEventId;
        return { ...state, events, lastEventId, seenKeys, status: "streaming" };
      }

      case "terminal":
        return isTerminal(state.status) ? state : { ...state, status: action.status, terminalReason: action.reason };

      case "reconnect":
        return isTerminal(state.status)
          ? state
          : { ...state, status: "reconnecting", lastEventId: action.lastEventId ?? state.lastEventId };

      case "abort":
        return { ...state, status: "aborted" };

      case "reset":
        return { ...INITIAL_STATE, seenKeys: new Set<string>() };
    }
  })();
  return result;
}

// ─── Hook interface ───────────────────────────────────────────────────────────

export interface UseConversationRunOptions {
  /** Gateway REST + SSE client. Null = hook stays idle. */
  apiClient: ApiClient | null;
  /** The conversation to run within. */
  conversationId: string | null;
  /** The agent to run. Required for real gateway; null keeps hook idle. */
  agentId: string | null;
  /** Optional injected fetch for testing (deterministic mock-SSE). */
  fetch?: typeof fetch;
}

export interface UseConversationRunResult {
  /** Current accumulated turn view props (pure; driven by events). */
  turn: TurnProps;
  /** Run lifecycle status. */
  status: RunStatus;
  /** Accumulated SSE events for the active run (pin sync, diagnostics). */
  events: RunEvent[];
  /** Optional terminal reason, e.g. "no-model" */
  terminalReason?: "no-model";
  /** Send a new user message to start a run. */
  send: (message: string) => void;
  /** Abort the running stream. */
  abort: () => void;
  /** Unique id for the active run */
  runId: string | null;
}

// ─── Default (idle) turn props ────────────────────────────────────────────────

const IDLE_TURN: TurnProps = {
  plan: [],
  reply: { text: "", status: "running" },
  status: "running",
  duration: undefined,
};

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useConversationRun(opts: UseConversationRunOptions): UseConversationRunResult {
  const [state, dispatch] = useReducer(runReducer, INITIAL_STATE);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);

  // Use a ref so the async streaming loop always reads the latest state.
  const stateRef = useRef(state);
  stateRef.current = state;

  // Keep opts stable for the async effect bodies.
  const optsRef = useRef(opts);
  optsRef.current = opts;

  // AbortController for the current stream.
  const abortRef = useRef<AbortController | null>(null);

  // Ref for the active run ID — updated imperatively when workflow is created.
  const runIdRef = useRef<string | null>(null);

  // Derived turn props from accumulated events (pure function).
  const turn = state.events.length > 0 ? partsToTurnProps(state.events, activeRunId) : IDLE_TURN;

  // ── Synchronize terminal status from turn props → hook status ──────────────
  // After every event, check if partsToTurnProps signaled a terminal status.
  // We do this via a separate effect so the reducer stays simple.
  // Also covers reconnecting: SSE may deliver completed frames while hook status
  // is still "reconnecting", leaving the composer stuck in isRunning.
  useEffect(() => {
    if (state.events.length === 0) {return;}
    if (state.status !== "streaming" && state.status !== "reconnecting") {return;}
    const props = partsToTurnProps(state.events, activeRunId);
    if (props.status === "done") {dispatch({ type: "terminal", status: "done" });}
    else if (props.status === "error") {dispatch({ type: "terminal", status: "error" });}
    else if (props.status === "aborted") {dispatch({ type: "terminal", status: "aborted" });}
  }, [state.events, state.status]);

  // ── Unmount cleanup ────────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // ── Public API ─────────────────────────────────────────────────────────────

  /**
   * send() — create a new workflow run then open the SSE stream.
   *
   * Implementation:
   *   1. Create workflow via POST /v1/workflows.
   *   2. Open SSE stream at /v1/workflows/:id/events.
   *   3. Feed frames through parseRunEventFrame + dispatch.
   *   4. On transient error, reconnect with Last-Event-ID.
   *   5. On terminal event (run.completed / run.failed / run.cancelled), stop.
   */
  const send = useCallback(
    (message: string) => {
      const { apiClient, conversationId, agentId, fetch: customFetch } = optsRef.current;
      if (!apiClient || !conversationId || !agentId) {
        return;
      }
      // Re-entrancy guard: block a duplicate send only while a run is IN FLIGHT.
      // A fresh send after a terminal run (done/error/aborted) must reset + restart
      // — that is the multi-turn path, NOT a no-op. (Bug 2 fix.)
      const s = stateRef.current.status;
      if (s === "connecting" || s === "streaming" || s === "reconnecting") {
        return;
      }

      dispatch({ type: "reset" });
      dispatch({ type: "connecting" });
      runIdRef.current = null;
      setActiveRunId(null);

      const ctrl = new AbortController();
      abortRef.current = ctrl;

      (async () => {
        try {
          // Step 1: create workflow run
          const workflow = await workflowsApi.create(apiClient, {
            conversationId,
            agentId,
            input: message,
          });

          if (ctrl.signal.aborted) {
            return;
          }
          // Resolve the run id across BOTH create-response shapes:
          //   - Python backend WorkflowCreatedPayload: { runId, classification } (camelCase)
          //   - legacy Bun gateway CreateWorkflowChatResponse: { run: { id }, ... }
          // Reading only workflow.run.id left runId undefined against the real
          // backend (it returns { runId }) → TypeError → silent dead run, the
          // root cause of "发送无响应". Mirror the tolerant lift already proven in
          // scripts/capture-golden-sse.ts.
          const created = workflow as unknown as {
            runId?: string;
            run?: { id?: string };
          };
          const runId = created.runId ?? created.run?.id;
          if (!runId) {
            throw new Error("workflow create response missing runId");
          }
          runIdRef.current = runId;
          setActiveRunId(runId);

          // Step 2 & 3: open SSE and consume events
          await streamRun({
            runId,
            base: apiClient.base,
            token: apiClient.token,
            ctrl,
            customFetch,
            dispatch,
            stateRef,
          });
        } catch (err) {
          if (!ctrl.signal.aborted) {
            console.error("[useConversationRun] send() failed:", err);
            dispatch({ type: "terminal", status: "error" });
          }
        }
      })();
    },
    [], // stable callback — reads from optsRef
  );

  const abort = useCallback(() => {
    abortRef.current?.abort();
    dispatch({ type: "abort" });
  }, []);

  return {
    turn,
    status: state.status,
    events: state.events,
    terminalReason: state.terminalReason,
    send,
    abort,
    runId: activeRunId,
  };
}

// ─── SSE stream runner (extracted for clarity) ────────────────────────────────

interface StreamRunOptions {
  runId: string;
  base: string;
  token: string;
  ctrl: AbortController;
  customFetch?: typeof fetch;
  dispatch: React.Dispatch<RunAction>;
  stateRef: React.MutableRefObject<RunState>;
}

async function streamRun(opts: StreamRunOptions): Promise<void> {
  const { runId, base, token, ctrl, customFetch, dispatch, stateRef } = opts;

  const MAX_RECONNECTS = 5;
  let reconnects = 0;

  while (!ctrl.signal.aborted) {
    try {
      dispatch({ type: "streaming" });

      const url = workflowEventsUrl(base, runId);
      const lastEventId = stateRef.current.lastEventId;

      const gen = sseStream({
        url,
        token,
        signal: ctrl.signal,
        lastEventId,
        fetch: customFetch,
      });

      for await (const frame of gen) {
        if (ctrl.signal.aborted) {return;}

        const event = parseRunEventFrame(frame);
        if (event) {
          dispatch({ type: "event", event, eventId: frame.id || undefined });

          // Check for terminal events directly (don't wait for the synchronization
          // effect — avoids a React render-cycle delay). One classifier, shared with
          // the fold, so the eager and lazy terminal reads cannot drift.
          const terminal = classifyTerminal(event);
          if (terminal) {
            dispatch({ type: "terminal", status: terminal.status, reason: terminal.reason });
            return;
          }
        }
      }

      // SSE stream ended without a terminal event — treat as done.
      if (!ctrl.signal.aborted) {
        dispatch({ type: "terminal", status: "done" });
      }
      return;
    } catch (err) {
      if (ctrl.signal.aborted) {return;}
      reconnects++;
      if (reconnects > MAX_RECONNECTS) {
        console.error("[useConversationRun] Max reconnects exceeded:", err);
        dispatch({ type: "terminal", status: "error" });
        return;
      }
      const lastEventId = stateRef.current.lastEventId;
      dispatch({ type: "reconnect", lastEventId });
      console.warn(`[useConversationRun] SSE error (reconnect ${reconnects}/${MAX_RECONNECTS}):`, err);
      // Brief backoff before reconnect
      await new Promise((r) => setTimeout(r, 100 * reconnects));
    }
  }
}

// Type import for React.Dispatch / React.MutableRefObject without bringing in JSX
import type React from "react";
