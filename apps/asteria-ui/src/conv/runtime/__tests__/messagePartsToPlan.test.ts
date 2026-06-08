import { test, expect, describe } from "bun:test";
import { z } from "zod";
import { messagePartsToPlan } from "../messagePartsToPlan";
import { partsToTurnProps } from "../partsToTurnProps";
import { MessagePartDtoSchema } from "@vulture/protocol/src/v1/conversation";
import conformanceFixture from "./__fixtures__/conformance_messages.json";
import type { RunEvent } from "../normalizeRunEvents";

// Parse through the protocol schema so fixtures are guaranteed wire-real.
function part(raw: unknown) {
  return MessagePartDtoSchema.parse(raw);
}

describe("messagePartsToPlan", () => {
  test("returns empty plan for undefined parts", () => {
    expect(messagePartsToPlan(undefined)).toEqual({ plan: [] });
  });

  test("returns empty plan for empty array", () => {
    expect(messagePartsToPlan([])).toEqual({ plan: [] });
  });

  test("text part contributes no plan step", () => {
    const parts = [part({ type: "text", text: "hello world" })];
    expect(messagePartsToPlan(parts)).toEqual({ plan: [] });
  });

  test("tool-call output-available → done tool step with args+result", () => {
    const parts = [
      part({
        type: "tool-call",
        callId: "c1",
        name: "read_file",
        input: { path: "/a/b.ts" },
        output: { ok: true },
        state: "output-available",
      }),
    ];
    const { plan } = messagePartsToPlan(parts);
    expect(plan).toHaveLength(1);
    expect(plan[0]).toMatchObject({
      kind: "tool",
      label: "read_file",
      target: "/a/b.ts",
      state: "done",
      args: JSON.stringify({ path: "/a/b.ts" }),
      result: JSON.stringify({ ok: true }),
    });
  });

  test("tool-call output-error → done step with note", () => {
    const parts = [
      part({
        type: "tool-call",
        callId: "c2",
        name: "write_file",
        input: { path: "/x.ts" },
        errorText: "permission denied",
        state: "output-error",
      }),
    ];
    const { plan } = messagePartsToPlan(parts);
    expect(plan[0]).toMatchObject({
      kind: "edit",
      state: "done",
      note: "permission denied",
    });
  });

  test("tool-call input-available (no output yet) → running approval step with correct details and callId/runId propagation", () => {
    const parts = [
      part({
        type: "tool-call",
        callId: "c3",
        name: "search",
        input: { q: "weather" },
        state: "input-available",
      }),
    ];
    const { plan } = messagePartsToPlan(parts, "run-12345");
    expect(plan[0]).toMatchObject({
      kind: "approval",
      state: "running",
      callId: "c3",
      runId: "run-12345",
    });
    expect(plan[0].result).toBeUndefined();
    expect(plan[0].note).toBeUndefined();
  });

  test("reasoning part → think step (capture-unconfirmed, surfaced not dropped)", () => {
    const parts = [part({ type: "reasoning", text: "let me think" })];
    const { plan } = messagePartsToPlan(parts);
    expect(plan).toEqual([{ kind: "think", state: "done", detail: "let me think" }]);
  });

  test("mixed order preserved: reasoning, tool, text", () => {
    const parts = [
      part({ type: "reasoning", text: "plan it" }),
      part({ type: "tool-call", callId: "c4", name: "ls", input: {}, output: [], state: "output-available" }),
      part({ type: "text", text: "done" }),
    ];
    const { plan } = messagePartsToPlan(parts);
    expect(plan.map((s) => s.kind)).toEqual(["think", "tool"]);
  });

  test("Stage 2: validates generated JSON fixture against MessagePartDtoSchema", () => {
    const parsed = conformanceFixture.map((item) => MessagePartDtoSchema.safeParse(item));
    expect(parsed.every((p) => p.success)).toBe(true);
  });

  test("Stage 3: Cross-Path Golden Parity asserts identical PlanStep arrays from REST history vs live SSE folding", () => {
    // 1. Fold history path using parsed parts from python-generated fixture
    const parsedHistoryParts = conformanceFixture.map((item) => MessagePartDtoSchema.parse(item));
    const { plan: historyPlan } = messagePartsToPlan(parsedHistoryParts);

    // 2. Synthesize isomorphic live SSE RunEvent list matching the exact same timeline
    const sseEvents: RunEvent[] = [
      { type: "run.started", createdAt: "2026-05-23T12:00:00Z" } as any,
      { type: "text.delta", text: "Sure, let's start the subagent.", createdAt: "2026-05-23T12:00:01Z" } as any,
      {
        type: "reasoning.done",
        text: "Thinking stage 1: need to delegate the task.",
        itemId: "item-think-1",
        createdAt: "2026-05-23T12:00:02Z",
      } as any,
      {
        type: "workflow.runtime.subagent.started",
        subRunId: "subrun-abc-1",
        task: "refactor the settings screen layout",
        subAgentId: "vulture-ui-engineer",
        createdAt: "2026-05-23T12:00:03Z",
      } as any,
      {
        type: "workflow.runtime.subagent.completed",
        subRunId: "subrun-abc-1",
        outcome: "completed",
        durationMs: 2300,
        finalText: "layout refactored with zero style regression",
        createdAt: "2026-05-23T12:00:04Z",
      } as any,
      {
        type: "reasoning.done",
        text: "Thinking stage 2: now checking if we need tool execution.",
        itemId: "item-think-2",
        createdAt: "2026-05-23T12:00:05Z",
      } as any,
      {
        type: "tool.input-available",
        callId: "call-tool-xyz-1",
        name: "writeFile",
        input: { path: "src/settings.tsx", content: "// modified" },
        createdAt: "2026-05-23T12:00:06Z",
      } as any,
      {
        type: "tool.output-available",
        callId: "call-tool-xyz-1",
        output: "Success",
        name: "writeFile",
        createdAt: "2026-05-23T12:00:07Z",
      } as any,
      { type: "text.delta", text: "Everything is completed successfully!", createdAt: "2026-05-23T12:00:08Z" } as any,
      { type: "run.completed", createdAt: "2026-05-23T12:00:09Z" } as any,
    ];

    // Fold live path
    const { plan: livePlan } = partsToTurnProps(sseEvents);

    // 3. Assert isomorphic golden parity!
    expect(historyPlan).toHaveLength(4);
    expect(livePlan).toHaveLength(4);

    expect(historyPlan).toEqual(livePlan);
  });

  test("Cross-Path parity: an errored tool folds identically from history parts vs live SSE", () => {
    // History: the persisted finalized part for a tool that ended in error.
    const historyParts = [
      part({
        type: "tool-call",
        callId: "c-err-1",
        name: "write_file",
        input: { path: "/etc/locked" },
        errorText: "permission denied",
        state: "output-error",
      }),
    ];
    const { plan: historyPlan } = messagePartsToPlan(historyParts);

    // Live: the same tool seen incrementally — input-available then output-error.
    const sseEvents: RunEvent[] = [
      { type: "run.started", createdAt: "2026-05-23T12:00:00Z" } as any,
      {
        type: "tool.input-available",
        callId: "c-err-1",
        name: "write_file",
        input: { path: "/etc/locked" },
        createdAt: "2026-05-23T12:00:01Z",
      } as any,
      {
        type: "tool.output-error",
        callId: "c-err-1",
        name: "write_file",
        errorText: "permission denied",
        createdAt: "2026-05-23T12:00:02Z",
      } as any,
      { type: "run.completed", createdAt: "2026-05-23T12:00:03Z" } as any,
    ];
    const { plan: livePlan } = partsToTurnProps(sseEvents);

    // The durable projection of an errored tool must match across both folds.
    expect(historyPlan).toEqual(livePlan);
    expect(historyPlan[0]).toMatchObject({
      kind: "edit",
      state: "done",
      note: "permission denied",
    });
  });

});
