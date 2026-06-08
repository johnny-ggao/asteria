/**
 * partsToTurnProps.ts
 *
 * PURE function (no React, no I/O, no side effects).
 *
 * Folds a gateway RunEvent[] sequence into the frozen view-prop model
 * defined in src/conv/turn/types.ts.
 *
 * Data flow:
 *   RunEvent[] → fold into intermediate state → map to { plan, reply, status, duration? }
 *
 * Output matches the FROZEN MsgTurnProps / PlanStep / TurnReplyProps shapes.
 *
 * PATTERN: eventsToVultureUiParts in apps/desktop-ui/src/lib/vultureUiMessageParts.ts
 */

import type {
  PlanStep,
  StepKind,
  StepState,
  TurnReplyProps,
  TurnStatus,
  TodoItem,
} from "../turn/types";
import type { RunEvent } from "./normalizeRunEvents";
import { classifyTerminal, getEventPayload } from "./normalizeRunEvents";
import {
  extractTarget,
  formatDuration,
  safeJsonString,
  toolKind,
} from "./planStepHelpers";

// ─── Output type ───────────────────────────────────────────────────────────

export interface TurnProps {
  plan: PlanStep[];
  reply: TurnReplyProps;
  status: TurnStatus;
  duration?: string;
  /**
   * tokenTotal: total tokens for this turn from RunDiagnostics.usage.totalTokens.
   * Undefined when backend has not emitted payload.usage yet.
   */
  tokenTotal?: number;
}

// ─── Internal state for folding ────────────────────────────────────────────

interface ToolStepEntry {
  index: number;
}

interface SubagentStepEntry {
  index: number;
}

// ─── Pure fold function ────────────────────────────────────────────────────

/**
 * Map a gateway RunEvent[] to the frozen view-prop model.
 *
 * Covers the full TurnStatus spectrum: running / done / error / aborted.
 * Pure: no React, no I/O, no mutations (uses spread / filter / map).
 */
export function partsToTurnProps(events: readonly RunEvent[], runId?: string | null): TurnProps {
  const plan: PlanStep[] = [];
  const toolIndex = new Map<string, ToolStepEntry>();
  const subagentIndex = new Map<string, SubagentStepEntry>();

  let replyText = "";
  let status: TurnStatus = "running";
  let startedAt: string | undefined;
  let endedAt: string | undefined;
  let memoryKeys: string[] = [];
  let tokenTotal: number | undefined;

  // Reasoning accumulator: itemId → accumulated text
  const reasoningTexts = new Map<string, string>();
  const reasoningIndices = new Map<string, number>();

  for (const event of events) {
    // One terminal classifier, shared with the eager stream loop, sets the run's
    // end + status for EVERY terminal type — including workflow.fake.completed,
    // which the per-case switch below used to silently miss (reconnect drift).
    const terminal = classifyTerminal(event);
    if (terminal) {
      endedAt = event.createdAt as string;
      status = terminal.status;
    }
    switch (event.type) {
      // ── Run lifecycle ──────────────────────────────────────────────────
      case "run.started": {
        startedAt = event.createdAt as string;
        break;
      }

      case "workflow.sdk.completed": {
        // Terminal end + status are set by the hoisted classifier above. C-2
        // defense-in-depth: if no text_delta frames arrived, fall back to
        // completed.finalText (top level after T1 lift; nested payload for depth).
        if (replyText.length === 0) {
          const topLevel = typeof event.finalText === "string" ? event.finalText : "";
          if (topLevel.length > 0) {
            replyText = topLevel;
          } else {
            const fromPayload = String(getEventPayload(event).finalText ?? "");
            if (fromPayload.length > 0) {
              replyText = fromPayload;
            }
          }
        }
        break;
      }

      case "workflow.context.built": {
        const payload = getEventPayload(event);
        const context =
          payload.context !== null && typeof payload.context === "object"
            ? (payload.context as Record<string, unknown>)
            : {};
        const provenance = Array.isArray(context.provenance) ? context.provenance : [];
        memoryKeys = provenance
          .map((entry) => {
            if (entry === null || typeof entry !== "object") {return null;}
            const key = (entry as Record<string, unknown>).key;
            return typeof key === "string" ? key : null;
          })
          .filter((key): key is string => typeof key === "string");
        break;
      }

      // ── Text deltas ────────────────────────────────────────────────────
      case "text.delta":
      case "workflow.sdk.text_delta": {
        const piece = typeof event.text === "string" ? event.text : "";
        replyText = appendTextDelta(replyText, piece);
        break;
      }

      // ── Reasoning (aliased from workflow.sdk.reasoning_delta) ──────────
      case "reasoning.delta": {
        const text = typeof event.text === "string" ? event.text : "";
        const itemId = typeof event.itemId === "string" ? event.itemId : "__default__";
        const prev = reasoningTexts.get(itemId) ?? "";
        const accumulated = prev + text;
        reasoningTexts.set(itemId, accumulated);

        if (reasoningIndices.has(itemId)) {
          const idx = reasoningIndices.get(itemId)!;
          const existing = plan[idx];
          plan[idx] = { ...existing, detail: accumulated, state: "running" };
        } else {
          const idx = plan.length;
          reasoningIndices.set(itemId, idx);
          plan.push({
            kind: "think",
            state: "running",
            detail: accumulated,
          });
        }
        break;
      }

      case "reasoning.done": {
        const text = typeof event.text === "string" ? event.text : "";
        const itemId = typeof event.itemId === "string" ? event.itemId : "__default__";
        reasoningTexts.set(itemId, text);

        if (reasoningIndices.has(itemId)) {
          const idx = reasoningIndices.get(itemId)!;
          const existing = plan[idx];
          plan[idx] = { ...existing, detail: text, state: "done" };
        } else {
          plan.push({
            kind: "think",
            state: "done",
            detail: text,
          });
        }
        break;
      }

      // ── Tool lifecycle (legacy internal types) ─────────────────────────
      case "tool.planned": {
        const callId = String(event.callId ?? "");
        const toolName = String(event.tool ?? "");
        const kind = toolKind(toolName);
        const idx = plan.length;
        toolIndex.set(callId, { index: idx });
        plan.push({
          kind,
          label: toolName,
          target: extractTarget(event.input),
          state: "pending",
          args: safeJsonString(event.input),
          callId,
          runId: (typeof event.runId === "string" ? event.runId : undefined) ?? (runId ?? undefined),
        });
        break;
      }

      case "tool.started": {
        const callId = String(event.callId ?? "");
        const entry = toolIndex.get(callId);
        if (entry !== undefined) {
          const existing = plan[entry.index];
          plan[entry.index] = { ...existing, state: "running" };
        }
        break;
      }

      case "tool.completed": {
        const callId = String(event.callId ?? "");
        const entry = toolIndex.get(callId);
        if (entry !== undefined) {
          const existing = plan[entry.index];
          plan[entry.index] = {
            ...existing,
            state: "done",
            result: safeJsonString(event.output),
          };
        }
        break;
      }

      case "tool.failed": {
        const callId = String(event.callId ?? "");
        const entry = toolIndex.get(callId);
        const errMsg = extractErrorMessage(event.error);
        if (entry !== undefined) {
          const existing = plan[entry.index];
          plan[entry.index] = {
            ...existing,
            state: "done",
            note: errMsg,
          };
        } else {
          // tool.failed without a preceding tool.planned
          plan.push({
            kind: "tool",
            label: "(unknown)",
            state: "done",
            note: errMsg,
          });
        }
        break;
      }

      case "tool.retrying": {
        const callId = String(event.callId ?? "");
        const toolName = String(event.tool ?? "");
        const entry = toolIndex.get(callId);
        if (entry !== undefined) {
          const existing = plan[entry.index];
          plan[entry.index] = { ...existing, kind: "retry", state: "running", label: toolName };
        }
        break;
      }

      // ── Tool lifecycle (OQ-3: aliased wire types from WORKFLOW_WIRE_TYPE_ALIASES)
      // workflow.sdk.tool_input_available → tool.input-available (aliased + lifted)
      // workflow.sdk.tool_output_available → tool.output-available (aliased + lifted)
      // workflow.sdk.tool_output_error → tool.output-error (aliased + lifted)
      case "tool.input-available": {
        const callId = String(event.callId ?? "");
        const toolName = String(event.name ?? "");
        const kind = toolKind(toolName);
        const idx = plan.length;
        toolIndex.set(callId, { index: idx });
        plan.push({
          kind,
          label: toolName,
          target: extractTarget(event.input),
          state: "running",
          args: safeJsonString(event.input),
          callId,
          runId: (typeof event.runId === "string" ? event.runId : undefined) ?? (runId ?? undefined),
        });
        break;
      }

      case "tool.output-available": {
        const callId = String(event.callId ?? "");
        const entry = toolIndex.get(callId);
        if (entry !== undefined) {
          const existing = plan[entry.index];
          plan[entry.index] = {
            ...existing,
            state: "done",
            result: safeJsonString(event.output),
          };
        } else {
          // output without preceding input (late join / resume)
          const toolName = String(event.name ?? "");
          plan.push({
            kind: toolKind(toolName),
            label: toolName,
            state: "done",
            result: safeJsonString(event.output),
          });
        }
        break;
      }

      case "tool.output-error": {
        const callId = String(event.callId ?? "");
        const entry = toolIndex.get(callId);
        const errorNote = typeof event.errorText === "string" ? event.errorText : "Tool error";
        if (entry !== undefined) {
          const existing = plan[entry.index];
          plan[entry.index] = {
            ...existing,
            state: "done",
            note: errorNote,
          };
        } else {
          const toolName = String(event.name ?? "");
          plan.push({
            kind: toolKind(toolName),
            label: toolName,
            state: "done",
            note: errorNote,
          });
        }
        break;
      }

      // ── Approval ───────────────────────────────────────────────────────
      case "tool.ask": {
        const askToolName = String(event.tool ?? "");
        plan.push({
          kind: "approval",
          label: askToolName,
          state: "running",
          note: String(event.reason ?? ""),
          args: formatApprovalArgs(askToolName, event.input),
          callId: String(event.callId ?? ""),
          approvalToken: String(event.approvalToken ?? ""),
          runId: String(event.runId ?? ""),
        });
        break;
      }

      case "approval.review": {
        // Update state if we can find the approval step
        const reviewStatus = String(event.status ?? "");
        const callId = String(event.callId ?? "");
        const approvalStepIdx = findApprovalStepIndex(plan, callId);
        if (approvalStepIdx >= 0) {
          const existing = plan[approvalStepIdx];
          const newState: StepState =
            reviewStatus === "approved" || reviewStatus === "denied" ? "done" : "running";
          plan[approvalStepIdx] = {
            ...existing,
            state: newState,
            callId: existing.callId ?? callId,
            runId: existing.runId ?? String(event.runId ?? ""),
          };
        }
        break;
      }

      // ── Subagent (legacy internal types) ──────────────────────────────
      case "subagent.started": {
        const subRunId = String(event.subRunId ?? "");
        const task = String(event.task ?? "");
        const subAgentId = String(event.subAgentId ?? "");
        const idx = plan.length;
        subagentIndex.set(subRunId, { index: idx });
        plan.push({
          kind: "subagent",
          label: subAgentId,
          state: "running",
          agent: subAgentId,
          task,
          status: "running",
        });
        break;
      }

      case "subagent.completed": {
        const subRunId = String(event.subRunId ?? "");
        const outcome = String(event.outcome ?? "completed");
        const entry = subagentIndex.get(subRunId);
        if (entry !== undefined) {
          const existing = plan[entry.index];
          const stepStatus: "done" | "error" =
            outcome === "completed" ? "done" : "error";
          const durationMs = typeof event.durationMs === "number" ? event.durationMs : 0;
          plan[entry.index] = {
            ...existing,
            state: "done",
            status: stepStatus,
            duration: durationMs > 0 ? formatDuration(durationMs) : undefined,
            finalNote: typeof event.finalText === "string" ? event.finalText : undefined,
          };
        }
        break;
      }

      // ── Subagent (OQ-3: real wire types — workflow.runtime.subagent.*)
      // These are NOT aliased; the wire type IS the internal type for subagents.
      // NOT in WORKFLOW_WIRE_LIFT_KEYS → payload fields not promoted to top level.
      // Must use getEventPayload(event) to read subRunId/task/subAgentId/outcome/durationMs.
      // Authority: appendWorkflowRuntimeEvent (server.ts:177-183) strips `type` and
      // puts all other PartialRunEvent fields under `payload` key.
      case "workflow.runtime.subagent.started": {
        const p = getEventPayload(event);
        const subRunId = String(p.subRunId ?? event.subRunId ?? "");
        const task = String(p.task ?? event.task ?? "");
        const subAgentId = String(p.subAgentId ?? event.subAgentId ?? "");
        const idx = plan.length;
        subagentIndex.set(subRunId, { index: idx });
        plan.push({
          kind: "subagent",
          label: subAgentId,
          state: "running",
          agent: subAgentId,
          task,
          status: "running",
        });
        break;
      }

      case "workflow.runtime.subagent.completed": {
        const p = getEventPayload(event);
        const subRunId = String(p.subRunId ?? event.subRunId ?? "");
        const outcome = String(p.outcome ?? event.outcome ?? "completed");
        const entry = subagentIndex.get(subRunId);
        if (entry !== undefined) {
          const existing = plan[entry.index];
          const stepStatus: "done" | "error" =
            outcome === "completed" ? "done" : "error";
          const rawDuration = p.durationMs ?? event.durationMs;
          const durationMs = typeof rawDuration === "number" ? rawDuration : 0;
          const rawFinalText = p.finalText ?? event.finalText;
          plan[entry.index] = {
            ...existing,
            state: "done",
            status: stepStatus,
            duration: durationMs > 0 ? formatDuration(durationMs) : undefined,
            finalNote: typeof rawFinalText === "string" ? rawFinalText : undefined,
          };
        }
        break;
      }

      // ── Todo ───────────────────────────────────────────────────────────
      case "workflow.todo.updated": {
        // Authority: packages/protocol/src/v1/todo.ts TodoStepSchema
        // Wire shape: { todos: [{ content, activeForm, status }], explanation }
        // status: "pending" | "in_progress" | "completed"
        // in_progress → render activeForm; pending/completed → render content
        const payload = getEventPayload(event);
        const todos = Array.isArray(payload.todos) ? payload.todos : [];
        const todoItems: TodoItem[] = todos.map((item: unknown) => {
          const i = item as Record<string, unknown>;
          const status = String(i.status ?? "pending");
          const state: TodoItem["state"] =
            status === "completed" ? "done" : status === "in_progress" ? "active" : "pending";
          const text =
            status === "in_progress"
              ? String(i.activeForm ?? i.content ?? "")
              : String(i.content ?? "");
          return { state, text };
        });
        const existingTodoIdx = findLastStepIndex(plan, "todo");
        if (existingTodoIdx >= 0) {
          const existing = plan[existingTodoIdx];
          plan[existingTodoIdx] = { ...existing, items: todoItems };
        } else {
          plan.push({ kind: "todo", state: "running", items: todoItems });
        }
        break;
      }

      // ── SDK lifecycle: agent_tool_start / agent_tool_end ──────────────
      // Authority: docs/superpowers/plans/2026-05-19-conv-sse-capture-weather.md
      //   wire type "workflow.sdk.lifecycle" — NOT in WORKFLOW_WIRE_TYPE_ALIASES
      //   (no alias) and NOT in WORKFLOW_WIRE_LIFT_KEYS (no lift) → payload NOT
      //   promoted to top level; must read via getEventPayload(event).
      // payload shape (1e-G gateway projection sdkProjection.ts:85-96):
      //   { event: "agent_tool_start"|"agent_tool_end"|"agent_start"|"agent_end"|"agent_handoff",
      //     agent?, tool?, callId?, input?, output? }
      // agent_start / agent_end / agent_handoff: run boundary signals, ignore.
      // agent_tool_start: push tool step (state:"running"), record callId→index in toolIndex.
      // agent_tool_end: look up callId in toolIndex, mark done + set result from payload.output;
      //   if no preceding start (late-join/resume), push fallback done step.
      case "workflow.sdk.lifecycle": {
        const p = getEventPayload(event);
        // Python backend (encode_canonical) uses payload.name + nested payload.data;
        // legacy gateway fixtures/tests use flat payload.event with top-level fields.
        const lifecycleEvent = String(p.name ?? p.event ?? "");
        const nested =
          p.data !== null && typeof p.data === "object"
            ? (p.data as Record<string, unknown>)
            : {};
        const callId = String(nested.callId ?? p.callId ?? "");
        const toolName = String(nested.tool ?? p.tool ?? "");
        const toolInput = nested.input ?? p.input;
        const toolOutput = nested.output ?? p.output;

        if (lifecycleEvent === "agent_tool_start") {
          const kind = toolKind(toolName);
          const idx = plan.length;
          toolIndex.set(callId, { index: idx });
          plan.push({
            kind,
            label: toolName,
            target: extractTarget(toolInput),
            state: "running",
            args: safeJsonString(toolInput),
            callId,
            runId: (typeof event.runId === "string" ? event.runId : undefined) ?? (runId ?? undefined),
          });
        } else if (lifecycleEvent === "agent_tool_end") {
          const entry = toolIndex.get(callId);
          if (entry !== undefined) {
            const existing = plan[entry.index];
            plan[entry.index] = {
              ...existing,
              state: "done",
              result: safeJsonString(toolOutput),
            };
          } else {
            // No preceding agent_tool_start (late-join / resume) — push fallback done step
            plan.push({
              kind: toolKind(toolName),
              label: toolName,
              state: "done",
              result: safeJsonString(toolOutput),
            });
          }
        }
        // agent_start / agent_end / agent_handoff: run boundary signals, no plan step
        break;
      }

      // ── Guardrail (e.g. D-04 deny-all hid a pinned skill's tools) ───────
      // Payload is nested (not in WORKFLOW_WIRE_LIFT_KEYS) → read via getEventPayload.
      // Shape: { name, message, data } (protocol WorkflowSdkGuardrailTriggeredPayload).
      // Surfaced as a visible notice so a silently-degraded no-tool run is
      // diagnosable instead of looking like a normal plain-text answer.
      case "workflow.sdk.guardrail_triggered": {
        const payload = getEventPayload(event);
        const message = typeof payload.message === "string" ? payload.message : "";
        const name = typeof payload.name === "string" ? payload.name : undefined;
        plan.push({
          kind: "notice",
          state: "done",
          label: "运行提示",
          detail: message,
          note: name,
        });
        break;
      }

      // ── Active skill pin (conversation-level; UI reads via extractPinnedSkillFromEvents)
      case "workflow.skill.active_changed":
        break;

      // ── Recoverable ────────────────────────────────────────────────────
      case "run.recoverable":
      case "workflow.recoverable": {
        // keep running; the hook owns reconnection
        break;
      }

      // ── Unhandled events are safely ignored ────────────────────────────
      default:
        break;
    }

    // ── tokenTotal lift (CONV-04 / D-01) ─────────────────────────────────
    // RunDiagnostics.usage.totalTokens is the single source of truth for
    // turn-level token counts. Lift from payload to top-level on the two
    // terminal events that may carry usage. Type guard rejects non-number,
    // non-finite, and negative totals so UI never renders bogus values.
    if (event.type === "workflow.sdk.completed" || event.type === "run.completed") {
      const total = extractTotalTokens(event);
      if (typeof total === "number" && Number.isFinite(total) && total >= 0) {
        tokenTotal = total;
      }
    }
  }

  // Compute duration string
  const duration = computeDuration(startedAt, endedAt);

  const reply: TurnReplyProps = {
    text: replyText,
    status,
    memoryKeys,
  };

  return { plan, reply, status, duration, tokenTotal };
}

/** Pulls `payload.usage.totalTokens` from a terminal event; returns the raw value (may not be a number). */
function extractTotalTokens(event: RunEvent): unknown {
  const payload = getEventPayload(event);
  const usage = payload.usage;
  if (usage === null || typeof usage !== "object") {return undefined;}
  return (usage as Record<string, unknown>).totalTokens;
}

/** Latest pinned skill from SSE `workflow.skill.active_changed` frames (undefined = no pin events yet). */
export function extractPinnedSkillFromEvents(events: readonly RunEvent[]): string | null | undefined {
  const changed = events.filter((e) => e.type === "workflow.skill.active_changed");
  if (changed.length === 0) {return undefined;}
  let pinned: string | null = null;
  for (const event of changed) {
    const payload = getEventPayload(event);
    const action = payload.action;
    const skillName = payload.skillName;
    if (action === "cleared" || skillName == null) {
      pinned = null;
    } else {
      pinned = String(skillName);
    }
  }
  return pinned;
}

// ─── Helpers ───────────────────────────────────────────────────────────────

function findLastStepIndex(plan: PlanStep[], kind: StepKind): number {
  for (let i = plan.length - 1; i >= 0; i--) {
    if (plan[i].kind === kind) {return i;}
  }
  return -1;
}

function findApprovalStepIndex(plan: PlanStep[], callId: string): number {
  if (callId.length > 0) {
    for (let i = plan.length - 1; i >= 0; i--) {
      if (plan[i].kind === "approval" && plan[i].callId === callId) {return i;}
    }
    return -1;
  }
  return findLastStepIndex(plan, "approval");
}

function formatApprovalArgs(toolName: string, input: unknown): string | undefined {
  // react-runtime/03 (ADR-0009 D5): render submit_plan's proposed steps as a
  // readable numbered plan for the approval card instead of raw JSON; other
  // tools keep the JSON arg string.
  if (toolName === "submit_plan" && input && typeof input === "object") {
    const steps = (input as { steps?: unknown }).steps;
    if (
      Array.isArray(steps) &&
      steps.length > 0 &&
      steps.every((s) => typeof s === "string")
    ) {
      return ["拟执行计划:", ...steps.map((s, i) => `${i + 1}. ${s}`)].join("\n");
    }
  }
  return safeJsonString(input);
}


function extractErrorMessage(error: unknown): string {
  if (error === null || typeof error !== "object") {return "Tool failed";}
  const err = error as Record<string, unknown>;
  return typeof err.message === "string" ? err.message : "Tool failed";
}

/**
 * Merge one text_delta chunk into accumulated reply text.
 * Handles incremental deltas, cumulative snapshots, and exact duplicate replays.
 */
export function appendTextDelta(accumulated: string, piece: string): string {
  if (piece.length === 0) {return accumulated;}
  if (accumulated.length === 0) {return piece;}
  if (accumulated === piece || accumulated.endsWith(piece)) {return accumulated;}
  if (piece.startsWith(accumulated)) {return piece;}
  return accumulated + piece;
}

function computeDuration(startedAt: string | undefined, endedAt: string | undefined): string | undefined {
  if (!startedAt || !endedAt) {return undefined;}
  try {
    const start = new Date(startedAt).getTime();
    const end = new Date(endedAt).getTime();
    const diffMs = end - start;
    if (!Number.isFinite(diffMs) || diffMs < 0) {return undefined;}
    return formatDuration(diffMs);
  } catch {
    return undefined;
  }
}
