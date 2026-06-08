import { describe, test, expect, spyOn } from "bun:test";
import {
  classifyTerminal,
  getEventPayload,
  parseRunEventFrame,
} from "../normalizeRunEvents";
import type { RunEvent } from "../normalizeRunEvents";
import type { SseFrame } from "../../../runtime/sse";

function ev(type: string, extra: Record<string, unknown> = {}): RunEvent {
  return { type, runId: "r1", seq: 0, createdAt: "t", ...extra } as RunEvent;
}

function frame(data: string, event = "message", id = "1"): SseFrame {
  return { id, event, data };
}

describe("parseRunEventFrame", () => {
  test("drops ping frames", () => {
    const result = parseRunEventFrame(frame("", "ping"));
    expect(result).toBeNull();
  });

  test("drops frames with empty data", () => {
    const result = parseRunEventFrame(frame("   ", "message"));
    expect(result).toBeNull();
  });

  test("malformed frame logging excludes raw SSE payload", () => {
    const errorSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      const result = parseRunEventFrame(
        frame('{"type":"workflow.sdk.text_delta","payload":{"text":"secret-token-123"'),
      );
      expect(result).toBeNull();
      const logged = errorSpy.mock.calls
        .flat()
        .map((part) => String(part))
        .join(" ");
      expect(logged).toContain("[normalizeRunEvents]");
      expect(logged).not.toContain("secret-token-123");
      expect(logged).not.toContain("workflow.sdk.text_delta");
    } finally {
      errorSpy.mockRestore();
    }
  });

  test("parses a well-formed run.started event", () => {
    const data = JSON.stringify({
      type: "run.started",
      runId: "r1",
      seq: 0,
      createdAt: "2026-05-18T00:00:00Z",
      agentId: "a1",
      model: "claude-3",
    });
    const result = parseRunEventFrame(frame(data));
    expect(result).not.toBeNull();
    expect(result!.type).toBe("run.started");
    expect(result!.runId).toBe("r1");
    expect(result!.seq).toBe(0);
  });

  test("applies WORKFLOW_WIRE_TYPE_ALIASES: workflow.sdk.reasoning_delta → reasoning.delta", () => {
    const data = JSON.stringify({
      type: "workflow.sdk.reasoning_delta",
      runId: "r1",
      seq: 1,
      createdAt: "2026-05-18T00:00:00Z",
      payload: { text: "thinking...", itemId: "i1" },
    });
    const result = parseRunEventFrame(frame(data));
    expect(result).not.toBeNull();
    // Type should be aliased to the wire canonical form
    expect(result!.type).toBe("reasoning.delta");
  });

  test("applies WORKFLOW_WIRE_LIFT_KEYS for reasoning.delta: text and itemId lifted to top level", () => {
    const data = JSON.stringify({
      type: "workflow.sdk.reasoning_delta",
      runId: "r1",
      seq: 2,
      createdAt: "2026-05-18T00:00:00Z",
      payload: { text: "reasoning text", itemId: "item-1" },
    });
    const result = parseRunEventFrame(frame(data));
    expect(result).not.toBeNull();
    expect(result!.text).toBe("reasoning text");
    expect(result!.itemId).toBe("item-1");
  });

  test("applies WORKFLOW_WIRE_TYPE_ALIASES: workflow.sdk.tool_input_available → tool.input-available", () => {
    const data = JSON.stringify({
      type: "workflow.sdk.tool_input_available",
      runId: "r1",
      seq: 3,
      createdAt: "2026-05-18T00:00:00Z",
      payload: { callId: "c1", name: "readFile", input: { path: "a.ts" } },
    });
    const result = parseRunEventFrame(frame(data));
    expect(result).not.toBeNull();
    expect(result!.type).toBe("tool.input-available");
  });

  test("applies WORKFLOW_WIRE_LIFT_KEYS for tool.input-available", () => {
    const data = JSON.stringify({
      type: "workflow.sdk.tool_input_available",
      runId: "r1",
      seq: 4,
      createdAt: "2026-05-18T00:00:00Z",
      payload: { callId: "c2", name: "bash", input: { cmd: "ls" } },
    });
    const result = parseRunEventFrame(frame(data));
    expect(result!.callId).toBe("c2");
    expect(result!.name).toBe("bash");
  });

  test("preserves seq ordering across multiple frames", () => {
    const frames = [0, 1, 2].map((seq) =>
      parseRunEventFrame(
        frame(JSON.stringify({ type: "text.delta", runId: "r1", seq, createdAt: "t", text: `t${seq}` })),
      ),
    );
    expect(frames.map((f) => f!.seq)).toEqual([0, 1, 2]);
  });

  test("non-aliased event passes through type unchanged", () => {
    const data = JSON.stringify({
      type: "run.completed",
      runId: "r1",
      seq: 5,
      createdAt: "2026-05-18T00:00:00Z",
      resultMessageId: "msg-1",
      finalText: "done",
    });
    const result = parseRunEventFrame(frame(data));
    expect(result!.type).toBe("run.completed");
  });

  // ── Real wire frame tests (T3-1 regression: kill the blind spot) ──────────
  // These frames use the EXACT shape from live SSE capture (workflowRunId,
  // payload-nested data, no top-level text/finalText before lift).

  test("REAL WIRE: workflow.sdk.text_delta payload.text lifted to top level", () => {
    const data = JSON.stringify({
      type: "workflow.sdk.text_delta",
      workflowRunId: "wr1",
      stage: "execution",
      source: "sdk",
      payload: { text: "你好" },
      seq: 4,
      createdAt: "2026-05-19T00:00:04Z",
    });
    const result = parseRunEventFrame(frame(data, "workflow.sdk.text_delta"));
    expect(result).not.toBeNull();
    expect(result!.type).toBe("workflow.sdk.text_delta");
    // After T1 lift, text must be promoted to top level
    expect(result!.text).toBe("你好");
  });

  test("REAL WIRE: workflow.sdk.completed payload.finalText lifted to top level", () => {
    const data = JSON.stringify({
      type: "workflow.sdk.completed",
      workflowRunId: "wr1",
      stage: "execution",
      source: "sdk",
      payload: { finalText: "你好，有什么我直接帮你处理？" },
      seq: 8,
      createdAt: "2026-05-19T00:00:08Z",
    });
    const result = parseRunEventFrame(frame(data, "workflow.sdk.completed"));
    expect(result).not.toBeNull();
    expect(result!.type).toBe("workflow.sdk.completed");
    expect(result!.finalText).toBe("你好，有什么我直接帮你处理？");
  });

  test("REAL WIRE: workflow.sdk.lifecycle passes through (not aliased, not lifted)", () => {
    const data = JSON.stringify({
      type: "workflow.sdk.lifecycle",
      workflowRunId: "wr1",
      stage: "execution",
      source: "sdk",
      payload: { event: "agent_start", agent: "local-work" },
      seq: 3,
      createdAt: "2026-05-19T00:00:03Z",
    });
    const result = parseRunEventFrame(frame(data, "workflow.sdk.lifecycle"));
    expect(result).not.toBeNull();
    expect(result!.type).toBe("workflow.sdk.lifecycle");
  });

  // OQ-4: workflowRunId → runId fallback
  test("OQ-4: workflowRunId promoted to runId when runId absent", () => {
    const data = JSON.stringify({
      type: "workflow.sdk.text_delta",
      workflowRunId: "wr-abc",
      stage: "execution",
      source: "sdk",
      payload: { text: "hi" },
      seq: 1,
      createdAt: "2026-05-19T00:00:01Z",
    });
    const result = parseRunEventFrame(frame(data, "workflow.sdk.text_delta"));
    expect(result).not.toBeNull();
    // runId should be set from workflowRunId
    expect(result!.runId).toBe("wr-abc");
  });

  // Task 1e-F: workflow.sdk.lifecycle with output field (1e-G改后 agent_tool_end shape)
  // Authority: apps/gateway/src/workflow/sdkProjection.ts:85-96 (case "lifecycle.event")
  //   payload: {event, agent, fromAgent?, toAgent?, tool?, callId?, input?, output?}
  //   output field added by 1e-G (truncateSdkToolResult, OQ-1e-4a 8KB cap)
  test("REAL WIRE 1e-G: workflow.sdk.lifecycle agent_tool_end with output — not aliased, not lifted, payload intact", () => {
    const payload = {
      event: "agent_tool_end",
      agent: "local-work",
      tool: "web_search",
      callId: "call_wxMcOQWdRmmpMwRFBVOQAaOm",
      input: { query: "今天 杭州 天气 成都 天气", limit: 5 },
      output: "杭州今天晴，成都多云", // 1e-G投影的截断result string
    };
    const data = JSON.stringify({
      id: "wfe-13",
      workflowRunId: "wf-65086866-15d4-40ea-8da9-d57dfa758f2c",
      stage: "execution",
      type: "workflow.sdk.lifecycle",
      source: "sdk",
      payload,
      seq: 13,
      createdAt: "2026-05-19T13:34:09.662Z",
    });
    const result = parseRunEventFrame(frame(data, "workflow.sdk.lifecycle"));
    expect(result).not.toBeNull();

    // type must NOT be aliased (workflow.sdk.lifecycle has no alias)
    expect(result!.type).toBe("workflow.sdk.lifecycle");

    // payload fields must NOT be lifted to top level (lifecycle not in WORKFLOW_WIRE_LIFT_KEYS)
    // i.e. event/tool/callId/output should NOT appear at top level (they live in result.payload)
    expect((result as Record<string, unknown>).event).toBeUndefined();
    expect((result as Record<string, unknown>).tool).toBeUndefined();
    expect((result as Record<string, unknown>).callId).toBeUndefined();
    expect((result as Record<string, unknown>).output).toBeUndefined();

    // payload object must be preserved intact with all 1e-G fields
    const p = (result as Record<string, unknown>).payload as Record<string, unknown>;
    expect(p).toBeDefined();
    expect(p.event).toBe("agent_tool_end");
    expect(p.tool).toBe("web_search");
    expect(p.callId).toBe("call_wxMcOQWdRmmpMwRFBVOQAaOm");
    expect(p.output).toBe("杭州今天晴，成都多云");
  });
});

describe("classifyTerminal", () => {
  test("done types: run.completed / workflow.sdk.completed / workflow.fake.completed", () => {
    for (const t of ["run.completed", "workflow.sdk.completed", "workflow.fake.completed"]) {
      expect(classifyTerminal(ev(t))).toEqual({ status: "done" });
    }
  });

  test("failed types map to error", () => {
    expect(classifyTerminal(ev("run.failed"))).toEqual({ status: "error" });
    expect(classifyTerminal(ev("workflow.sdk.failed"))).toEqual({ status: "error" });
  });

  test("workflow.sdk.failed with payload.source=model carries the no-model reason", () => {
    expect(classifyTerminal(ev("workflow.sdk.failed", { payload: { source: "model" } }))).toEqual({
      status: "error",
      reason: "no-model",
    });
    // source=model also detected when lifted to the top level (no nested payload).
    expect(classifyTerminal(ev("workflow.sdk.failed", { source: "model" }))).toEqual({
      status: "error",
      reason: "no-model",
    });
    // a non-model failure stays a plain error.
    expect(classifyTerminal(ev("workflow.sdk.failed", { payload: { source: "tool" } }))).toEqual({
      status: "error",
    });
  });

  test("cancelled types map to aborted", () => {
    expect(classifyTerminal(ev("run.cancelled"))).toEqual({ status: "aborted" });
    expect(classifyTerminal(ev("workflow.cancelled"))).toEqual({ status: "aborted" });
  });

  test("non-terminal events return null", () => {
    for (const t of ["run.started", "text.delta", "tool.planned", "workflow.sdk.lifecycle"]) {
      expect(classifyTerminal(ev(t))).toBeNull();
    }
  });
});

describe("getEventPayload", () => {
  test("returns the nested payload object when present", () => {
    expect(getEventPayload(ev("x", { payload: { finalText: "hi" } }))).toEqual({ finalText: "hi" });
  });

  test("falls back to the event itself when payload is absent (lifted to top level)", () => {
    const e = ev("x", { finalText: "lifted" });
    expect(getEventPayload(e).finalText).toBe("lifted");
  });

  test("a null payload falls back to the event itself", () => {
    const e = ev("x", { payload: null, finalText: "top" });
    expect(getEventPayload(e).finalText).toBe("top");
  });
});
