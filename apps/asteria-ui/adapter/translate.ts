/**
 * Translate openclaw `agent` events → the vulture frontend's internal RunEvent
 * frames, while accumulating the rich `parts[]` the frontend re-renders from
 * history after a run completes.
 *
 * Two outputs from one event stream:
 *   1. live frames  — fed to the SSE writer (partsToTurnProps folds them live)
 *   2. message parts — persisted on the assistant Message so the same tool /
 *      reasoning cards survive the post-run `/messages` refetch (messagePartsToPlan).
 *
 * Event/data shapes (openclaw core, read-only):
 *   - assistant: { text (cumulative), delta (incremental), mediaUrls? }
 *   - thinking:  { text (cumulative), delta }
 *   - tool start: { phase:"start", name, toolCallId, args }
 *   - tool result:{ phase:"result", name, toolCallId, meta?, isError, result }
 *     (result/partialResult are stripped unless the run is verbose=full)
 *   - lifecycle: { phase:"start" | "end" | "error", error? }
 * Frontend contract:
 *   - live internal types consumed by src/conv/runtime/partsToTurnProps.ts
 *   - persisted MessagePartDto union: packages/protocol/src/v1/conversation.ts
 */

import type { AgentEventPayload } from "./gateway-ws";

/** A live frame body; the SSE writer stamps runId/seq/createdAt on top. */
export type OutFrame = { type: string; [key: string]: unknown };

/** Persisted MessagePartDto (subset we can produce from the agent stream). */
export type MessagePart =
  | { type: "text"; text: string }
  | { type: "reasoning"; text: string }
  | {
      type: "tool-call";
      callId: string;
      name: string;
      input: unknown;
      output?: unknown;
      errorText?: string;
      state: "input-available" | "output-available" | "output-error";
    };

export type Terminal = "done" | "error";

export interface HandleResult {
  frames: OutFrame[];
  terminal?: Terminal;
}

const asStr = (v: unknown): string => (typeof v === "string" ? v : "");
const asRecord = (v: unknown): Record<string, unknown> =>
  v !== null && typeof v === "object" ? (v as Record<string, unknown>) : {};

/** Render an arbitrary tool result/error into a short string message. */
function toErrorMessage(result: unknown): string {
  if (typeof result === "string") {return result;}
  if (result !== null && typeof result === "object") {
    const msg = (result as Record<string, unknown>).message;
    if (typeof msg === "string") {return msg;}
    try {
      return JSON.stringify(result).slice(0, 500);
    } catch {
      return "tool error";
    }
  }
  return "tool error";
}

interface ToolPart {
  index: number; // position in `parts`
  callId: string;
  name: string;
  input: unknown;
}

/**
 * Stateful per-run translator. Feed it each agent event in order; collect the
 * emitted frames for the live SSE stream and, on completion, read `replyText`
 * + `buildParts()` to persist the assistant message.
 */
export class RunTranslator {
  private readonly agentId: string;
  private readonly model: string;

  replyText = "";
  private reasoningText = "";
  private reasoningIndex = -1;
  private readonly parts: MessagePart[] = [];
  private readonly tools = new Map<string, ToolPart>();
  private errorText: string | undefined;

  constructor(agentId: string, model: string) {
    this.agentId = agentId;
    this.model = model;
  }

  getError(): string | undefined {
    return this.errorText;
  }

  /** Snapshot of persisted parts (reasoning + tool-call) in event order. */
  buildParts(): MessagePart[] {
    return this.parts.map((p) => ({ ...p }));
  }

  handle(evt: AgentEventPayload): HandleResult {
    switch (evt.stream) {
      case "lifecycle":
        return this.handleLifecycle(asStr(evt.data.phase), evt.data);
      case "assistant":
        return this.handleAssistant(evt.data);
      case "thinking":
        return this.handleThinking(evt.data);
      case "tool":
        return this.handleTool(asStr(evt.data.phase), evt.data);
      // "error" (seq gap) and anything else: nothing to render.
      default:
        return { frames: [] };
    }
  }

  private handleLifecycle(phase: string, data: Record<string, unknown>): HandleResult {
    if (phase === "start") {
      return { frames: [{ type: "run.started", agentId: this.agentId, model: this.model }] };
    }
    if (phase === "end") {
      return { frames: [], terminal: "done" };
    }
    if (phase === "error") {
      this.errorText = asStr(data.error) || "agent run failed";
      return { frames: [], terminal: "error" };
    }
    return { frames: [] };
  }

  private handleAssistant(data: Record<string, unknown>): HandleResult {
    const text = asStr(data.text);
    const delta = asStr(data.delta);
    if (text) {this.replyText = text;} // cumulative snapshot is authoritative
    const piece = delta || text;
    if (!piece) {return { frames: [] };}
    return { frames: [{ type: "text.delta", text: piece }] };
  }

  private handleThinking(data: Record<string, unknown>): HandleResult {
    const text = asStr(data.text);
    const delta = asStr(data.delta);
    if (text) {this.reasoningText = text;}
    // Persisted reasoning part (single block, updated in place).
    if (this.reasoningText) {
      if (this.reasoningIndex < 0) {
        this.reasoningIndex = this.parts.length;
        this.parts.push({ type: "reasoning", text: this.reasoningText });
      } else {
        this.parts[this.reasoningIndex] = { type: "reasoning", text: this.reasoningText };
      }
    }
    const piece = delta || text;
    if (!piece) {return { frames: [] };}
    return { frames: [{ type: "reasoning.delta", text: piece, itemId: "r0" }] };
  }

  private handleTool(phase: string, data: Record<string, unknown>): HandleResult {
    const callId = asStr(data.toolCallId);
    const name = asStr(data.name);
    if (!callId) {return { frames: [] };}

    if (phase === "start") {
      // Persisted MessagePartDto requires non-empty name + present input (strict
      // zod union on the /messages refetch); coalesce so the reply still sticks.
      const safeName = name || "tool";
      const input = "args" in data && data.args !== undefined ? data.args : null;
      const index = this.parts.length;
      this.parts.push({ type: "tool-call", callId, name: safeName, input, state: "input-available" });
      this.tools.set(callId, { index, callId, name: safeName, input });
      return {
        frames: [
          { type: "tool.planned", callId, tool: safeName, input },
          { type: "tool.started", callId },
        ],
      };
    }

    if (phase === "result") {
      const isError = data.isError === true;
      const result = "result" in data ? data.result : undefined;
      const entry = this.tools.get(callId);
      if (isError) {
        const errorText = toErrorMessage(result);
        if (entry) {
          this.parts[entry.index] = {
            type: "tool-call",
            callId,
            name: entry.name || name,
            input: entry.input,
            errorText,
            state: "output-error",
          };
        }
        return { frames: [{ type: "tool.failed", callId, error: { message: errorText } }] };
      }
      if (entry) {
        this.parts[entry.index] = {
          type: "tool-call",
          callId,
          name: entry.name || name,
          input: entry.input,
          output: result,
          state: "output-available",
        };
      }
      return { frames: [{ type: "tool.completed", callId, output: result }] };
    }

    // phase === "update": partial result; not surfaced to keep the stream terse.
    return { frames: [] };
  }
}
