/**
 * messagePartsToPlan.ts
 *
 * PURE function (no React, no I/O). Folds a persisted MessagePartDto[]
 * (protocol discriminated union: text | reasoning | tool-call | subagent) into
 * the frozen PlanStep[] view model.
 *
 * This is the HISTORY path. It is DISTINCT from partsToTurnProps.ts, which folds
 * SSE RunEvent[] (a different wire shape) for the LIVE path. The two share the
 * pure helpers (planStepHelpers.ts) and are locked to the same durable
 * PlanStep[] projection by the cross-fold parity test, but stay separate
 * functions: their input contracts differ (incremental events vs finalized
 * parts), so they are not merged into one.
 *
 * Source of truth for input shape:
 *   packages/protocol/src/v1/conversation.ts MessagePartDtoSchema
 * Only text | reasoning | tool-call | subagent are persisted as parts; todo,
 * guardrail notices, and the live approval prompt are live-only SSE signals the
 * history view cannot reconstruct (known limit, by design).
 */

import type { MessagePartDto } from "@vulture/protocol/src/v1/conversation";
import type { PlanStep } from "../turn/types";
import {
  extractTarget,
  formatDuration,
  safeJsonString,
  toolKind,
} from "./planStepHelpers";

export interface MessagePartsPlanResult {
  plan: PlanStep[];
}

export function messagePartsToPlan(
  parts: readonly MessagePartDto[] | undefined,
  runId?: string,
): MessagePartsPlanResult {
  if (!parts || parts.length === 0) {return { plan: [] };}
  const plan: PlanStep[] = [];
  for (const p of parts) {
    if (p.type === "text") {
      // reply body — not a plan step
      continue;
    }
    if (p.type === "reasoning") {
      // capture-unconfirmed: surfaced as think step, never silently dropped
      plan.push({ kind: "think", state: "done", detail: p.text });
      continue;
    }
    if (p.type === "subagent") {
      const step: PlanStep = {
        kind: "subagent",
        label: p.agent,
        state: p.status === "running" ? "running" : "done",
        agent: p.agent,
        task: p.task,
        status: p.status,
      };
      if (p.durationMs !== undefined && p.durationMs > 0) {
        step.duration = formatDuration(p.durationMs);
      }
      if (p.finalNote !== undefined) {
        step.finalNote = p.finalNote;
      }
      plan.push(step);
      continue;
    }
    // p.type === "tool-call"
    const kind = p.state === "input-available" ? "approval" : toolKind(p.name);
    const step: PlanStep = {
      kind,
      label: p.name,
      target: extractTarget(p.input),
      state: p.state === "input-available" ? "running" : "done",
      args: safeJsonString(p.input),
      callId: p.callId,
      runId: runId,
    };
    if (p.state === "output-available") {
      step.result = safeJsonString(p.output);
    } else if (p.state === "output-error") {
      step.note =
        typeof p.errorText === "string" && p.errorText.length > 0
          ? p.errorText
          : "Tool error";
    }
    plan.push(step);
  }
  return { plan };
}
