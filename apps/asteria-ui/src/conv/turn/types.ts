/**
 * S2a shared prop types for turn-block components.
 *
 * These are pure view props — no run-state ownership.
 * S10 will adapt AI SDK UIMessage.parts to these shapes.
 */

export type StepKind =
  | "think"
  | "tool"
  | "parallel"
  | "subagent"
  | "retry"
  | "todo"
  | "websearch"
  | "edit"
  | "approval"
  | "notice";

export type StepState = "done" | "running" | "pending";

export type TurnStatus = "running" | "done" | "error" | "aborted";

// ─── Per-kind detail field types ─────────────────────────────────────────────

export interface ParallelToolItem {
  name: string;
  arg: string;
  latency: string;
}

export interface RetryAttempt {
  status: "fail" | "ok";
  reason: string;
  dt: string;
}

export interface TodoItem {
  state: "done" | "active" | "pending";
  text: string;
  note?: string;
}

export interface WebSearchResult {
  title: string;
  host: string;
  /** CSS color string for favicon placeholder */
  fav?: string;
}

export interface PlanStep {
  kind: StepKind;
  label?: string;
  /** Mono-spaced file path or target name shown after label */
  target?: string;
  state: StepState;
  /** Human-readable duration shown in meta when done */
  duration?: string;
  /** Short note shown in meta */
  note?: string;

  // ── Detail fields (used by StepDetail, kind-specific) ─────────────────────
  /** Generic prose detail (think kind; or fallback for any kind) */
  detail?: string;
  /** Tool/edit: raw args string (JSON or human-readable) */
  args?: string;
  /** Tool/edit: result string */
  result?: string;
  /** Parallel: list of parallel tool calls */
  tools?: ParallelToolItem[];
  /** Retry: list of attempts */
  attempts?: RetryAttempt[];
  /** Todo: list of todo items */
  items?: TodoItem[];
  /** Websearch: query string */
  query?: string;
  /** Websearch: list of results */
  results?: WebSearchResult[];
  /** Subagent: agent identifier */
  agent?: string;
  /** Subagent: task description */
  task?: string;
  /** Subagent: completion status for SubagentPanel */
  status?: "done" | "running" | "error";
  /** Subagent: final note */
  finalNote?: string;

  // ── Approval fields (only used by approval kind) ──────────────────────────
  /** Unique identifier of the tool call awaiting approval */
  callId?: string;
  /** Security token for approval authentication */
  approvalToken?: string;
  /** Unique run identifier associated with this step */
  runId?: string;
}

import type { ApiClient } from "../../runtime/apiClient";

export interface PlanFoldProps {
  steps: PlanStep[];
  status: TurnStatus;
  /** Human-readable elapsed time, e.g. "42s" — shown when done */
  duration?: string;
  /** Start expanded; defaults to true when status=running */
  defaultOpen?: boolean;
  /** Optional gateway client for dispatching approvals */
  client?: ApiClient;
}

export interface TurnReplyProps {
  text: string;
  status: TurnStatus;
  memoryKeys?: string[];
}

export interface MsgTurnProps {
  plan: PlanStep[];
  replyText: string;
  status: TurnStatus;
  duration?: string;
  client?: ApiClient;
  memoryKeys?: string[];
  /**
   * tokenTotal: total tokens for this turn from RunDiagnostics.usage.totalTokens (CONV-04).
   * Undefined → no token tag rendered.
   */
  tokenTotal?: number;
}
