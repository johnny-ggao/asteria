/**
 * normalizeRunEvents.ts
 *
 * Converts raw SSE frames from the Vulture gateway into typed RunEvent objects.
 *
 * Responsibilities:
 *   - Drop ping / empty frames
 *   - JSON.parse the frame data
 *   - Apply WORKFLOW_WIRE_TYPE_ALIASES (internal type → wire type)
 *   - Apply WORKFLOW_WIRE_LIFT_KEYS (lift payload fields to top level)
 *
 * The RunEvent union is defined locally (mirrors apps/gateway/src/runEvents.ts shape)
 * to avoid importing from gateway. Only @vulture/protocol DTOs and wire tables
 * are imported from packages.
 *
 * PATTERN: shape mirrors apps/desktop-ui/src/hooks/useRunStream.ts parseRunEventFrame()
 */

import {
  WORKFLOW_WIRE_LIFT_KEYS,
  WORKFLOW_WIRE_TYPE_ALIASES,
} from "@vulture/protocol/src/v1/workflow";
import type { SseFrame } from "../../runtime/sse";
import type { AppError } from "@vulture/protocol/src/v1/error";

// ─── Local RunEvent union (mirrors apps/gateway/src/runEvents.ts) ──────────
// Defined locally to avoid cross-app imports. Shape must stay in sync with gateway.

interface RunEventBase {
  runId: string;
  seq: number;
  createdAt: string;
  [key: string]: unknown;
}

export type RunEvent = RunEventBase & { type: string };

// Typed variants used for narrowing in partsToTurnProps
export type RunEventStarted = RunEventBase & {
  type: "run.started";
  agentId: string;
  model: string;
};
export type RunEventTextDelta = RunEventBase & {
  type: "text.delta";
  text: string;
};
export type RunEventToolPlanned = RunEventBase & {
  type: "tool.planned";
  callId: string;
  tool: string;
  input: unknown;
};
export type RunEventToolStarted = RunEventBase & {
  type: "tool.started";
  callId: string;
};
export type RunEventToolCompleted = RunEventBase & {
  type: "tool.completed";
  callId: string;
  output: unknown;
};
export type RunEventToolFailed = RunEventBase & {
  type: "tool.failed";
  callId: string;
  error: AppError;
};
export type RunEventToolAsk = RunEventBase & {
  type: "tool.ask";
  callId: string;
  tool: string;
  input?: unknown;
  reason: string;
  approvalToken: string;
};
export type RunEventApprovalReview = RunEventBase & {
  type: "approval.review";
  callId: string;
  tool: string;
  status: "reviewing" | "approved" | "denied" | "needs_user" | "error";
  risk?: "low" | "medium" | "high" | "critical";
  reason?: string;
};
export type RunEventRunRecoverable = RunEventBase & {
  type: "run.recoverable";
  reason: "gateway_restarted" | "incomplete_tool" | "approval_pending";
  message: string;
};
export type RunEventToolRetrying = RunEventBase & {
  type: "tool.retrying";
  callId: string;
  tool: string;
  input: unknown;
};
export type RunEventSubagentStarted = RunEventBase & {
  type: "subagent.started";
  subRunId: string;
  subAgentId: string;
  agentChain: readonly string[];
  task: string;
  parentToolCallId: string;
};
export type RunEventSubagentCompleted = RunEventBase & {
  type: "subagent.completed";
  subRunId: string;
  subAgentId: string;
  outcome: "completed" | "failed" | "timed_out" | "cancelled";
  finalText?: string;
  error?: string;
  durationMs: number;
};
export type RunEventCompleted = RunEventBase & {
  type: "run.completed";
  resultMessageId: string;
  finalText: string;
};
export type RunEventFailed = RunEventBase & {
  type: "run.failed";
  error: AppError;
};
export type RunEventCancelled = RunEventBase & {
  type: "run.cancelled";
};
// Aliased reasoning types (after WORKFLOW_WIRE_TYPE_ALIASES applied)
export type RunEventReasoningDelta = RunEventBase & {
  type: "reasoning.delta";
  text: string;
  itemId?: string;
};
export type RunEventReasoningDone = RunEventBase & {
  type: "reasoning.done";
  text: string;
  itemId?: string;
};

// ─── Normalize helper ──────────────────────────────────────────────────────

function normalizeRunEvent(raw: Record<string, unknown>): RunEvent {
  const rawType = typeof raw.type === "string" ? raw.type : "";

  // Apply wire type alias if one exists
  const resolvedType = WORKFLOW_WIRE_TYPE_ALIASES[rawType] ?? rawType;

  // OQ-4: gateway events carry workflowRunId (not runId). Mirror desktop-ui
  // useRunStream.ts:236-238: promote workflowRunId → runId when runId absent.
  const runId =
    typeof raw.runId === "string"
      ? raw.runId
      : typeof raw.workflowRunId === "string"
        ? raw.workflowRunId
        : undefined;

  let event: Record<string, unknown> = {
    ...raw,
    type: resolvedType,
    ...(runId !== undefined ? { runId } : {}),
  };

  // Apply lift keys: promote payload fields to top level
  const liftKeys = WORKFLOW_WIRE_LIFT_KEYS[resolvedType];
  if (liftKeys && Array.isArray(liftKeys)) {
    const payload = raw.payload;
    if (payload !== null && typeof payload === "object") {
      const payloadObj = payload as Record<string, unknown>;
      const lifted: Record<string, unknown> = {};
      for (const key of liftKeys) {
        if (key in payloadObj) {
          lifted[key] = payloadObj[key];
        }
      }
      event = { ...event, ...lifted };
    }
  }

  return event as RunEvent;
}

// ─── Public API ────────────────────────────────────────────────────────────

/**
 * Parse an SSE frame into a typed RunEvent.
 * Returns null for ping frames or frames with empty data.
 *
 * Applies WORKFLOW_WIRE_TYPE_ALIASES and WORKFLOW_WIRE_LIFT_KEYS from
 * @vulture/protocol so this frontend consumer stays in sync with the gateway
 * SSE writer without drift.
 */
export function parseRunEventFrame(frame: SseFrame): RunEvent | null {
  if (frame.event === "ping" || frame.data.trim().length === 0) {
    return null;
  }

  try {
    const raw = JSON.parse(frame.data) as Record<string, unknown>;
    return normalizeRunEvent(raw);
  } catch {
    console.error("[normalizeRunEvents] Failed to parse SSE frame", {
      event: frame.event,
      id: frame.id,
      dataLength: frame.data.length,
    });
    return null;
  }
}

// ─── Terminal classification + payload reading ───────────────────────────────
// The single source of truth for "which event ends a run, and how", consumed by
// BOTH the eager stream loop (useConversationRun) and the lazy fold
// (partsToTurnProps) so the two cannot drift — e.g. workflow.fake.completed was
// handled eagerly but silently missed by the fold before this seam.

export type TerminalStatus = "done" | "error" | "aborted";

export interface TerminalSignal {
  status: TerminalStatus;
  /** A failed run whose failure was the model itself (no usable model ref). */
  reason?: "no-model";
}

const TERMINAL_DONE_TYPES = new Set([
  "run.completed",
  "workflow.sdk.completed",
  "workflow.fake.completed",
]);
const TERMINAL_FAILED_TYPES = new Set(["run.failed", "workflow.sdk.failed"]);
const TERMINAL_CANCELLED_TYPES = new Set(["run.cancelled", "workflow.cancelled"]);

/**
 * Read an event's payload as a flat object, whether it arrived nested under
 * `payload` or already lifted to the top level. The one payload reader shared by
 * every consumer — replaces an ad-hoc `event.payload as Record<...>` cast.
 */
export function getEventPayload(event: RunEvent): Record<string, unknown> {
  const top = event as unknown as { payload?: unknown };
  if (top.payload !== null && top.payload !== undefined && typeof top.payload === "object") {
    return top.payload as Record<string, unknown>;
  }
  return event as unknown as Record<string, unknown>;
}

/**
 * Classify whether an event terminates the run, and into which status. Returns
 * null for non-terminal events. The single map from event type → terminal status
 * (+ the no-model failure reason); both the eager and fold paths consume it.
 */
export function classifyTerminal(event: RunEvent): TerminalSignal | null {
  const type = event.type;
  if (TERMINAL_DONE_TYPES.has(type)) {return { status: "done" };}
  if (TERMINAL_FAILED_TYPES.has(type)) {
    if (type === "workflow.sdk.failed" && getEventPayload(event).source === "model") {
      return { status: "error", reason: "no-model" };
    }
    return { status: "error" };
  }
  if (TERMINAL_CANCELLED_TYPES.has(type)) {return { status: "aborted" };}
  return null;
}
