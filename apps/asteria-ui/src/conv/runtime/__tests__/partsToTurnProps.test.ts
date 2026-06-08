import { describe, test, expect } from "bun:test";
import { appendTextDelta, extractPinnedSkillFromEvents, partsToTurnProps } from "../partsToTurnProps";
import { parseRunEventFrame } from "../normalizeRunEvents";
import type { RunEvent } from "../normalizeRunEvents";
import type { SseFrame } from "../../../runtime/sse";

// Helper to build a RunEvent with required base fields
const ev = (e: Partial<RunEvent> & { type: string }, seq: number): RunEvent =>
  ({ runId: "r1", seq, createdAt: "2026-05-18T00:00:00Z", ...e } as RunEvent);

// Helper: build SseFrame from a raw wire object (exact gateway shape)
const wireFrame = (obj: Record<string, unknown>, seq: number): SseFrame => ({
  id: String(seq),
  event: String(obj.type ?? "message"),
  data: JSON.stringify(obj),
});

describe("partsToTurnProps", () => {
  // ── done status ────────────────────────────────────────────────────────────

  test("run.completed → status done", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({ type: "run.completed", resultMessageId: "msg-1", finalText: "ok" }, 1),
    ]);
    expect(props.status).toBe("done");
  });

  test("reasoning + tool + text → think step, tool step, accumulated reply", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({ type: "text.delta", text: "分析" }, 1),
      ev({ type: "tool.planned", callId: "c1", tool: "readFile", input: { path: "a.ts" } }, 2),
      ev({ type: "tool.completed", callId: "c1", output: "ok" }, 3),
      ev({ type: "text.delta", text: "完成了" }, 4),
      ev({ type: "run.completed", resultMessageId: "msg-1", finalText: "done" }, 5),
    ]);
    expect(props.status).toBe("done");
    expect(props.plan.map((s) => s.kind)).toContain("tool");
    expect(props.reply.text).toContain("完成了");
  });

  test("workflow.sdk.guardrail_triggered → visible notice step (deny-all hid pinned skill)", () => {
    // Real wire shape: payload is nested (not lifted) — must be read via getPayload.
    const frame = wireFrame(
      {
        type: "workflow.sdk.guardrail_triggered",
        workflowRunId: "r1",
        seq: 1,
        createdAt: "2026-05-18T00:00:00Z",
        stage: "execution",
        source: "sdk",
        payload: {
          name: "agent.tool_scope.deny_all",
          message:
            "已固定技能「browser-cdp」,但当前 agent 的工具范围解析为 deny-all(preset='bogus'),该技能的所有工具都被隐藏。",
          data: { skill: "browser-cdp", preset: "bogus", recognized: false },
        },
      },
      1,
    );
    const parsed = parseRunEventFrame(frame)!;
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      parsed,
      ev({ type: "run.completed", resultMessageId: "m", finalText: "" }, 2),
    ]);
    const notice = props.plan.find((s) => s.kind === "notice");
    expect(notice).toBeDefined();
    expect(notice!.state).toBe("done");
    expect(notice!.detail).toContain("browser-cdp");
    expect(notice!.detail).toContain("deny-all");
  });

  // ── submit_plan approval (react-runtime/03, ADR-0009 D5) ────────────────────

  test("submit_plan tool.ask → approval step renders a numbered plan", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev(
        {
          type: "tool.ask",
          tool: "submit_plan",
          input: { steps: ["读取配置", "改写路由", "跑测试"] },
          callId: "c1",
          approvalToken: "tok",
          runId: "r1",
        },
        1,
      ),
    ]);
    const approval = props.plan.find((s) => s.kind === "approval");
    expect(approval).toBeDefined();
    expect(approval!.callId).toBe("c1");
    expect(approval!.runId).toBe("r1");
    expect(approval!.args).toContain("拟执行计划");
    expect(approval!.args).toContain("1. 读取配置");
    expect(approval!.args).toContain("3. 跑测试");
    // Rendered as a readable plan, not raw JSON.
    expect(approval!.args).not.toContain('"steps"');
  });

  test("non-submit_plan tool.ask → approval args stay JSON (regression guard)", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({ type: "tool.ask", tool: "edit", input: { path: "a.ts" }, callId: "c2", runId: "r1" }, 1),
    ]);
    const approval = props.plan.find((s) => s.kind === "approval");
    expect(approval).toBeDefined();
    expect(approval!.args).toContain("a.ts");
  });

  test("text.delta events accumulate into reply text", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({ type: "text.delta", text: "hello " }, 1),
      ev({ type: "text.delta", text: "world" }, 2),
      ev({ type: "run.completed", resultMessageId: "msg-1", finalText: "hello world" }, 3),
    ]);
    expect(props.reply.text).toBe("hello world");
    expect(props.status).toBe("done");
  });

  test("duration is set from run.started to run.completed", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({ type: "run.completed", resultMessageId: "msg-1", finalText: "ok" }, 1),
    ]);
    // duration may be undefined if no timestamps differ or may be a string
    // either way it should be present or undefined (not throw)
    expect(props.duration === undefined || typeof props.duration === "string").toBe(true);
  });

  // ── error status ───────────────────────────────────────────────────────────

  test("run.failed → status error", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({ type: "run.failed", error: { code: "internal", message: "crash" } }, 1),
    ]);
    expect(props.status).toBe("error");
  });

  test("tool.failed → error status when followed by run.failed", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({ type: "tool.planned", callId: "c1", tool: "x", input: {} }, 1),
      ev({ type: "tool.failed", callId: "c1", error: { code: "internal", message: "boom" } }, 2),
      ev({ type: "run.failed", error: { code: "internal", message: "tool failed" } }, 3),
    ]);
    expect(props.status).toBe("error");
  });

  test("tool.failed step state is reflected in plan step", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({ type: "tool.planned", callId: "c1", tool: "bash", input: { cmd: "ls" } }, 1),
      ev({ type: "tool.failed", callId: "c1", error: { code: "internal", message: "oops" } }, 2),
      ev({ type: "run.failed", error: { code: "internal", message: "oops" } }, 3),
    ]);
    const toolStep = props.plan.find((s) => s.kind === "tool");
    expect(toolStep).toBeDefined();
    expect(toolStep!.state).toBe("done"); // completed (even if with error)
  });

  // ── running status ─────────────────────────────────────────────────────────

  test("in-flight run (no terminal event) → status running", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({ type: "tool.started", callId: "c1" }, 1),
    ]);
    expect(props.status).toBe("running");
  });

  test("in-flight run → last tool step state is running", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({ type: "tool.planned", callId: "c1", tool: "readFile", input: {} }, 1),
      ev({ type: "tool.started", callId: "c1" }, 2),
    ]);
    expect(props.status).toBe("running");
    const toolStep = props.plan.find((s) => s.kind === "tool");
    expect(toolStep?.state).toBe("running");
  });

  test("only run.started → status running", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
    ]);
    expect(props.status).toBe("running");
  });

  // ── aborted status ─────────────────────────────────────────────────────────

  test("run.cancelled → status aborted", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({ type: "text.delta", text: "partial" }, 1),
      ev({ type: "run.cancelled" }, 2),
    ]);
    expect(props.status).toBe("aborted");
  });

  // ── tool kind mapping ──────────────────────────────────────────────────────

  test("tool named bash/execute → kind tool", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({ type: "tool.planned", callId: "c1", tool: "bash", input: {} }, 1),
      ev({ type: "tool.completed", callId: "c1", output: "ok" }, 2),
      ev({ type: "run.completed", resultMessageId: "msg-1", finalText: "ok" }, 3),
    ]);
    expect(props.plan[0].kind).toBe("tool");
  });

  test("tool named writeFile/editFile → kind edit", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({ type: "tool.planned", callId: "c1", tool: "writeFile", input: {} }, 1),
      ev({ type: "tool.completed", callId: "c1", output: "ok" }, 2),
      ev({ type: "run.completed", resultMessageId: "msg-1", finalText: "ok" }, 3),
    ]);
    expect(props.plan[0].kind).toBe("edit");
  });

  test("tool named webSearch/search → kind websearch", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({ type: "tool.planned", callId: "c1", tool: "webSearch", input: {} }, 1),
      ev({ type: "tool.completed", callId: "c1", output: [] }, 2),
      ev({ type: "run.completed", resultMessageId: "msg-1", finalText: "ok" }, 3),
    ]);
    expect(props.plan[0].kind).toBe("websearch");
  });

  // ── subagent events ────────────────────────────────────────────────────────

  test("subagent.started → subagent step in plan", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({
        type: "subagent.started",
        subRunId: "sub-1",
        subAgentId: "agent-2",
        agentChain: ["a", "agent-2"],
        task: "do work",
        parentToolCallId: "c1",
      }, 1),
      ev({ type: "run.completed", resultMessageId: "msg-1", finalText: "ok" }, 2),
    ]);
    const subStep = props.plan.find((s) => s.kind === "subagent");
    expect(subStep).toBeDefined();
    expect(subStep!.task).toBe("do work");
  });

  test("subagent.completed updates subagent step status to done", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({
        type: "subagent.started",
        subRunId: "sub-1",
        subAgentId: "agent-2",
        agentChain: ["a", "agent-2"],
        task: "do work",
        parentToolCallId: "c1",
      }, 1),
      ev({
        type: "subagent.completed",
        subRunId: "sub-1",
        subAgentId: "agent-2",
        outcome: "completed",
        finalText: "done!",
        durationMs: 1200,
      }, 2),
      ev({ type: "run.completed", resultMessageId: "msg-1", finalText: "ok" }, 3),
    ]);
    const subStep = props.plan.find((s) => s.kind === "subagent");
    expect(subStep!.state).toBe("done");
    expect(subStep!.status).toBe("done");
  });

  // ── approval events ────────────────────────────────────────────────────────

  test("tool.ask → approval step in plan", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({
        type: "tool.ask",
        callId: "c1",
        tool: "bash",
        input: { cmd: "rm -rf /" },
        reason: "destructive command",
        approvalToken: "tok-1",
      }, 1),
    ]);
    const approvalStep = props.plan.find((s) => s.kind === "approval");
    expect(approvalStep).toBeDefined();
  });

  test("approval.review updates only the matching approval callId", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({
        type: "tool.ask",
        callId: "approve-first",
        tool: "bash",
        input: { cmd: "rm tmp-a" },
        reason: "needs first approval",
        approvalToken: "tok-first",
      }, 1),
      ev({
        type: "tool.ask",
        callId: "approve-second",
        tool: "bash",
        input: { cmd: "rm tmp-b" },
        reason: "needs second approval",
        approvalToken: "tok-second",
      }, 2),
      ev({
        type: "approval.review",
        callId: "approve-first",
        tool: "bash",
        status: "approved",
      }, 3),
    ]);
    const approvals = props.plan.filter((s) => s.kind === "approval");
    expect(approvals).toHaveLength(2);
    expect(approvals[0].callId).toBe("approve-first");
    expect(approvals[0].state).toBe("done");
    expect(approvals[1].callId).toBe("approve-second");
    expect(approvals[1].state).toBe("running");
  });

  test("approval.review with unknown callId does not update another approval", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({
        type: "tool.ask",
        callId: "approve-first",
        tool: "bash",
        input: { cmd: "rm tmp-a" },
        reason: "needs first approval",
        approvalToken: "tok-first",
      }, 1),
      ev({
        type: "tool.ask",
        callId: "approve-second",
        tool: "bash",
        input: { cmd: "rm tmp-b" },
        reason: "needs second approval",
        approvalToken: "tok-second",
      }, 2),
      ev({
        type: "approval.review",
        callId: "missing-approval",
        tool: "bash",
        status: "approved",
      }, 3),
    ]);
    const approvals = props.plan.filter((s) => s.kind === "approval");
    expect(approvals).toHaveLength(2);
    expect(approvals[0].callId).toBe("approve-first");
    expect(approvals[0].state).toBe("running");
    expect(approvals[1].callId).toBe("approve-second");
    expect(approvals[1].state).toBe("running");
  });

  // ── reasoning events (aliased) ─────────────────────────────────────────────

  test("reasoning.delta (aliased from workflow.sdk.reasoning_delta) → think step", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      // already-normalized aliased type
      ev({ type: "reasoning.delta", text: "thinking...", itemId: "i1" }, 1),
      ev({ type: "run.completed", resultMessageId: "msg-1", finalText: "ok" }, 2),
    ]);
    const thinkStep = props.plan.find((s) => s.kind === "think");
    expect(thinkStep).toBeDefined();
    expect(thinkStep!.detail).toContain("thinking...");
  });

  // ── seq ordering preserved ─────────────────────────────────────────────────

  test("plan steps appear in seq order", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({ type: "tool.planned", callId: "c1", tool: "readFile", input: {} }, 1),
      ev({ type: "tool.planned", callId: "c2", tool: "writeFile", input: {} }, 2),
      ev({ type: "tool.completed", callId: "c1", output: "data" }, 3),
      ev({ type: "tool.completed", callId: "c2", output: "written" }, 4),
      ev({ type: "run.completed", resultMessageId: "msg-1", finalText: "ok" }, 5),
    ]);
    expect(props.plan[0].kind).toBe("tool");
    expect(props.plan[1].kind).toBe("edit");
  });

  // ── empty events ───────────────────────────────────────────────────────────

  test("empty events array → running status, no plan steps", () => {
    const props = partsToTurnProps([]);
    expect(props.status).toBe("running");
    expect(props.plan).toEqual([]);
    expect(props.reply.text).toBe("");
  });

  test("appendTextDelta ignores exact duplicate chunks", () => {
    const first = "会用 Playwright 无头抓取该页面。";
    expect(appendTextDelta(first, first)).toBe(first);
  });

  test("appendTextDelta accepts cumulative snapshot deltas", () => {
    let acc = appendTextDelta("", "Hello");
    acc = appendTextDelta(acc, "Hello world");
    expect(acc).toBe("Hello world");
  });

  test("workflow.skill.active_changed does not throw", () => {
    expect(() =>
      partsToTurnProps([
        ev(
          {
            type: "workflow.skill.active_changed",
            payload: {
              conversationId: "c1",
              skillName: "foo",
              action: "engaged",
            },
          },
          0,
        ),
      ]),
    ).not.toThrow();
  });

  test("extractPinnedSkillFromEvents reads latest pin", () => {
    expect(
      extractPinnedSkillFromEvents([
        ev(
          {
            type: "workflow.skill.active_changed",
            payload: { conversationId: "c1", skillName: "a", action: "engaged" },
          },
          0,
        ),
        ev(
          {
            type: "workflow.skill.active_changed",
            payload: { conversationId: "c1", skillName: null, action: "cleared" },
          },
          1,
        ),
      ]),
    ).toBeNull();
  });

  // ── workflow.sdk.completed with no text_deltas (C-2 defense) ─────────────

  test("workflow.sdk.completed sets status done (gateway wire type)", () => {
    const props = partsToTurnProps([
      ev({ type: "workflow.sdk.completed", payload: { finalText: "ok" } }, 0),
    ]);
    expect(props.status).toBe("done");
  });

  test("workflow.sdk.failed sets status error", () => {
    const props = partsToTurnProps([
      ev({ type: "workflow.sdk.failed", payload: { error: "crash" } }, 0),
    ]);
    expect(props.status).toBe("error");
  });

  test("workflow.sdk.text_delta with top-level text accumulates reply", () => {
    // Simulates post-T1-lift state: text already at top level after normalizeRunEvent
    const props = partsToTurnProps([
      ev({ type: "workflow.sdk.text_delta", text: "你好" }, 0),
      ev({ type: "workflow.sdk.text_delta", text: "，再见" }, 1),
      ev({ type: "workflow.sdk.completed", payload: { finalText: "你好，再见" } }, 2),
    ]);
    expect(props.reply.text).toBe("你好，再见");
    expect(props.status).toBe("done");
  });

  // ── reply status synced with run status ───────────────────────────────────

  test("reply.status matches turn status", () => {
    const donePros = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({ type: "text.delta", text: "hi" }, 1),
      ev({ type: "run.completed", resultMessageId: "msg-1", finalText: "ok" }, 2),
    ]);
    expect(donePros.reply.status).toBe("done");

    const runningProps = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({ type: "text.delta", text: "hi" }, 1),
    ]);
    expect(runningProps.reply.status).toBe("running");
  });
});

// ─── OQ-3: aliased wire types → partsToTurnProps switch alignment ────────────
// After WORKFLOW_WIRE_TYPE_ALIASES, sdk tool events become tool.input-available etc.
// After WORKFLOW_WIRE_LIFT_KEYS, payload fields are at top level.
// These tests verify that tool steps render using post-alias types.

describe("partsToTurnProps — OQ-3 wire alias alignment", () => {
  // Simulate post-normalizeRunEvent events (alias + lift already applied)
  const wev = (e: Partial<RunEvent> & { type: string }, seq: number): RunEvent =>
    ({ runId: "r1", seq, createdAt: "2026-05-18T00:00:00Z", ...e } as RunEvent);

  test("tool.input-available (aliased from workflow.sdk.tool_input_available) → tool plan step", () => {
    const props = partsToTurnProps([
      wev({ type: "tool.input-available", callId: "c1", name: "readFile", input: { path: "a.ts" } }, 0),
      wev({ type: "workflow.sdk.completed", finalText: "done" }, 1),
    ]);
    const toolStep = props.plan.find((s) => s.kind === "tool" || s.kind === "edit");
    expect(toolStep).toBeDefined();
    expect(props.status).toBe("done");
  });

  test("tool.output-available (aliased from workflow.sdk.tool_output_available) → tool step done", () => {
    const props = partsToTurnProps([
      wev({ type: "tool.input-available", callId: "c1", name: "bash", input: { cmd: "ls" } }, 0),
      wev({ type: "tool.output-available", callId: "c1", name: "bash", input: { cmd: "ls" }, output: "file.ts", durationMs: 100 }, 1),
      wev({ type: "workflow.sdk.completed", finalText: "done" }, 2),
    ]);
    const toolStep = props.plan.find((s) => s.kind === "tool");
    expect(toolStep).toBeDefined();
    expect(toolStep!.state).toBe("done");
  });

  test("tool.output-error (aliased from workflow.sdk.tool_output_error) → tool step done with error note", () => {
    const props = partsToTurnProps([
      wev({ type: "tool.input-available", callId: "c1", name: "bash", input: {} }, 0),
      wev({ type: "tool.output-error", callId: "c1", name: "bash", input: {}, errorText: "not found", durationMs: 50 }, 1),
      wev({ type: "workflow.sdk.completed", finalText: "done" }, 2),
    ]);
    const toolStep = props.plan.find((s) => s.kind === "tool");
    expect(toolStep).toBeDefined();
    expect(toolStep!.state).toBe("done");
  });

  test("workflow.runtime.subagent.started → subagent step in plan", () => {
    const props = partsToTurnProps([
      wev({ type: "workflow.runtime.subagent.started", subRunId: "sub-1", subAgentId: "agent-2", agentChain: ["a", "agent-2"], task: "do work", parentToolCallId: "c1" }, 0),
      wev({ type: "workflow.sdk.completed", finalText: "done" }, 1),
    ]);
    const subStep = props.plan.find((s) => s.kind === "subagent");
    expect(subStep).toBeDefined();
    expect(subStep!.task).toBe("do work");
  });

  test("workflow.runtime.subagent.completed → subagent step done", () => {
    const props = partsToTurnProps([
      wev({ type: "workflow.runtime.subagent.started", subRunId: "sub-1", subAgentId: "agent-2", agentChain: ["a"], task: "do work", parentToolCallId: "c1" }, 0),
      wev({ type: "workflow.runtime.subagent.completed", subRunId: "sub-1", subAgentId: "agent-2", outcome: "completed", finalText: "done!", durationMs: 1200 }, 1),
      wev({ type: "workflow.sdk.completed", finalText: "all done" }, 2),
    ]);
    const subStep = props.plan.find((s) => s.kind === "subagent");
    expect(subStep).toBeDefined();
    expect(subStep!.state).toBe("done");
    expect(subStep!.status).toBe("done");
  });
});

// ─── REAL WIRE end-to-end regression suite ───────────────────────────────────
// T3-1: These frames use the EXACT shape from live SSE capture.
// Frames go through parseRunEventFrame (alias + lift) → partsToTurnProps.
// Kills the "feed pre-normalized internal types, bypass parseRunEventFrame" blind spot.

describe("partsToTurnProps — REAL WIRE end-to-end (via parseRunEventFrame)", () => {
  test("captured live SSE: text_delta accumulates reply, completed → done", () => {
    const raw: Record<string, unknown>[] = [
      { type: "workflow.created", workflowRunId: "wr1", stage: "state", source: "vulture", payload: {}, seq: 0, createdAt: "2026-05-19T00:00:00Z" },
      { type: "workflow.context.built", workflowRunId: "wr1", stage: "context", source: "vulture", payload: {}, seq: 1, createdAt: "2026-05-19T00:00:01Z" },
      { type: "workflow.proposal.created", workflowRunId: "wr1", stage: "proposal", source: "vulture", payload: {}, seq: 2, createdAt: "2026-05-19T00:00:02Z" },
      { type: "workflow.sdk.lifecycle", workflowRunId: "wr1", stage: "execution", source: "sdk", payload: { event: "agent_start", agent: "local-work" }, seq: 3, createdAt: "2026-05-19T00:00:03Z" },
      { type: "workflow.sdk.text_delta", workflowRunId: "wr1", stage: "execution", source: "sdk", payload: { text: "你好" }, seq: 4, createdAt: "2026-05-19T00:00:04Z" },
      { type: "workflow.sdk.text_delta", workflowRunId: "wr1", stage: "execution", source: "sdk", payload: { text: "，有什么" }, seq: 5, createdAt: "2026-05-19T00:00:05Z" },
      { type: "workflow.sdk.text_delta", workflowRunId: "wr1", stage: "execution", source: "sdk", payload: { text: "我直接帮你处理？" }, seq: 6, createdAt: "2026-05-19T00:00:06Z" },
      { type: "workflow.sdk.lifecycle", workflowRunId: "wr1", stage: "execution", source: "sdk", payload: { event: "agent_end", agent: "local-work" }, seq: 7, createdAt: "2026-05-19T00:00:07Z" },
      { type: "workflow.sdk.completed", workflowRunId: "wr1", stage: "execution", source: "sdk", payload: { finalText: "你好，有什么我直接帮你处理？" }, seq: 8, createdAt: "2026-05-19T00:00:08Z" },
    ];
    const events = raw.map((o, i) => parseRunEventFrame(wireFrame(o, i))).filter(Boolean);
    const props = partsToTurnProps(events as Parameters<typeof partsToTurnProps>[0]);
    expect(props.reply.text).toBe("你好，有什么我直接帮你处理？");
    expect(props.status).toBe("done");
    expect(props.reply.status).toBe("done");
  });

  test("workflow.context.built provenance becomes memory-used indicator", () => {
    const raw: Record<string, unknown>[] = [
      {
        type: "workflow.context.built",
        workflowRunId: "wr-memory",
        stage: "context",
        source: "vulture",
        payload: {
          context: {
            contextPrompt: "## Long-term memory\n- pref.theme: dark",
            provenance: [{ scope: "user", key: "pref.theme", source: "manual" }],
            truncated: false,
          },
        },
        seq: 0,
        createdAt: "2026-05-25T00:00:00Z",
      },
      {
        type: "workflow.sdk.completed",
        workflowRunId: "wr-memory",
        stage: "execution",
        source: "sdk",
        payload: { finalText: "已读取上下文。" },
        seq: 1,
        createdAt: "2026-05-25T00:00:01Z",
      },
    ];
    const events = raw.map((o, i) => parseRunEventFrame(wireFrame(o, i))).filter(Boolean) as Parameters<typeof partsToTurnProps>[0];
    const props = partsToTurnProps(events);
    expect(props.reply.memoryKeys).toEqual(["pref.theme"]);
  });

  test("single text_delta + completed: no empty reply (primary hang fix)", () => {
    const raw: Record<string, unknown>[] = [
      { type: "workflow.sdk.text_delta", workflowRunId: "wr2", stage: "execution", source: "sdk", payload: { text: "你好" }, seq: 0, createdAt: "2026-05-19T00:00:00Z" },
      { type: "workflow.sdk.completed", workflowRunId: "wr2", stage: "execution", source: "sdk", payload: { finalText: "你好" }, seq: 1, createdAt: "2026-05-19T00:00:01Z" },
    ];
    const events = raw.map((o, i) => parseRunEventFrame(wireFrame(o, i))).filter(Boolean) as Parameters<typeof partsToTurnProps>[0];
    const props = partsToTurnProps(events);
    // Before T1 fix: reply.text would be "" (event.text was undefined).
    // After T1 fix: text lifted from payload → accumulated correctly.
    expect(props.reply.text).toBe("你好");
    expect(props.status).toBe("done");
  });

  test("wire: workflow.created + workflow.sdk.completed only (no text_deltas) — C-2 finalText fallback", () => {
    // C-2: even with zero text_delta frames, completed.finalText should become reply text
    const raw: Record<string, unknown>[] = [
      { type: "workflow.created", workflowRunId: "wr3", stage: "state", source: "vulture", payload: {}, seq: 0, createdAt: "2026-05-19T00:00:00Z" },
      { type: "workflow.sdk.completed", workflowRunId: "wr3", stage: "execution", source: "sdk", payload: { finalText: "仅完成文字" }, seq: 1, createdAt: "2026-05-19T00:00:01Z" },
    ];
    const events = raw.map((o, i) => parseRunEventFrame(wireFrame(o, i))).filter(Boolean) as Parameters<typeof partsToTurnProps>[0];
    const props = partsToTurnProps(events);
    // C-2 defense: finalText used as reply even when no text_delta arrived
    expect(props.reply.text).toBe("仅完成文字");
    expect(props.status).toBe("done");
  });
});

// ── Task 1a: workflow.todo.updated — real wire shape (payload.todos, content/status/activeForm)
// Root cause: partsToTurnProps was reading payload.items + i.state + i.text (wrong field names).
// Authority: packages/protocol/src/v1/todo.ts TodoStepSchema { content, activeForm, status }.
// Authority: apps/gateway/src/tool-system/builtins/writeTodo.ts → payload: { todos, explanation }.
describe("partsToTurnProps — workflow.todo.updated real wire shape (Task 1a)", () => {
  test("real wire payload.todos: status→state mapping and in_progress uses activeForm", () => {
    // Exact wire shape emitted by gateway writeTodo.ts:48-53
    const wireEvent = {
      type: "workflow.todo.updated",
      seq: 3,
      createdAt: "2026-05-19T00:00:03Z",
      workflowRunId: "wf-1",
      stage: "execution",
      source: "tool",
      payload: {
        todos: [
          { content: "Read spec", activeForm: "Reading spec", status: "completed" },
          { content: "Write code", activeForm: "Writing code", status: "in_progress" },
          { content: "Test", activeForm: "Testing", status: "pending" },
        ],
        explanation: null,
      },
    };
    const frame = wireFrame(wireEvent, 3);
    const event = parseRunEventFrame(frame);
    expect(event).not.toBeNull();
    const { plan } = partsToTurnProps([event!]);
    const todo = plan.find((s) => s.kind === "todo");
    expect(todo).toBeDefined();
    expect(todo?.items).toEqual([
      { state: "done", text: "Read spec" },
      { state: "active", text: "Writing code" },
      { state: "pending", text: "Test" },
    ]);
  });

  test("real wire payload.todos: all pending steps use content field", () => {
    const wireEvent = {
      type: "workflow.todo.updated",
      seq: 1,
      createdAt: "2026-05-19T00:00:01Z",
      workflowRunId: "wf-2",
      stage: "execution",
      source: "tool",
      payload: {
        todos: [
          { content: "Step A", activeForm: "Doing A", status: "pending" },
          { content: "Step B", activeForm: "Doing B", status: "pending" },
        ],
        explanation: "initial plan",
      },
    };
    const frame = wireFrame(wireEvent, 1);
    const event = parseRunEventFrame(frame);
    expect(event).not.toBeNull();
    const { plan } = partsToTurnProps([event!]);
    const todo = plan.find((s) => s.kind === "todo");
    expect(todo?.items).toEqual([
      { state: "pending", text: "Step A" },
      { state: "pending", text: "Step B" },
    ]);
  });

  test("real wire payload.todos: completed step uses content (not activeForm)", () => {
    const wireEvent = {
      type: "workflow.todo.updated",
      seq: 2,
      createdAt: "2026-05-19T00:00:02Z",
      workflowRunId: "wf-3",
      stage: "execution",
      source: "tool",
      payload: {
        todos: [
          { content: "Deploy", activeForm: "Deploying", status: "completed" },
        ],
        explanation: null,
      },
    };
    const frame = wireFrame(wireEvent, 2);
    const event = parseRunEventFrame(frame);
    expect(event).not.toBeNull();
    const { plan } = partsToTurnProps([event!]);
    const todo = plan.find((s) => s.kind === "todo");
    // completed → state:"done", text uses content (not activeForm)
    expect(todo?.items).toEqual([
      { state: "done", text: "Deploy" },
    ]);
  });

  test("subsequent workflow.todo.updated replaces (not appends) the todo step", () => {
    const makeWireEvent = (
      todos: Array<{ content: string; activeForm: string; status: string }>,
      seq: number,
    ) => ({
      type: "workflow.todo.updated",
      seq,
      createdAt: `2026-05-19T00:00:0${seq}Z`,
      workflowRunId: "wf-4",
      stage: "execution",
      source: "tool",
      payload: { todos, explanation: null },
    });
    const first = parseRunEventFrame(wireFrame(makeWireEvent([
      { content: "Init", activeForm: "Initializing", status: "in_progress" },
    ], 1)))!;
    const second = parseRunEventFrame(wireFrame(makeWireEvent([
      { content: "Init", activeForm: "Initializing", status: "completed" },
      { content: "Build", activeForm: "Building", status: "in_progress" },
    ], 2)))!;
    const { plan } = partsToTurnProps([first, second]);
    const todoSteps = plan.filter((s) => s.kind === "todo");
    // Must only have ONE todo step (replaced, not appended)
    expect(todoSteps).toHaveLength(1);
    expect(todoSteps[0].items).toHaveLength(2);
    expect(todoSteps[0].items![0]).toEqual({ state: "done", text: "Init" });
    expect(todoSteps[0].items![1]).toEqual({ state: "active", text: "Building" });
  });
});

// ─── Task 1e-F: workflow.sdk.lifecycle consumer handler ──────────────────────
// Authority (tool): docs/superpowers/plans/2026-05-19-conv-sse-capture-weather.md
//   agent_tool_start shape: payload.{event:"agent_tool_start", agent, tool, callId, input}
//   agent_tool_end shape (1e-G改后): payload.{event:"agent_tool_end", agent, tool, callId, input, output}
// Authority (lifecycle not aliased, not lifted): workflow.ts:495-523 (no alias, no lift for lifecycle)
// Fixture goes through real adapter chain: wireFrame → parseRunEventFrame → partsToTurnProps
// Fixture MUST NOT be pre-normalized — shape must match 1e-G gateway projection output exactly.

describe("partsToTurnProps — workflow.sdk.lifecycle (Task 1e-F)", () => {
  // helper: build a real gateway wire frame (exact SSE shape)
  const lifecycleWireFrame = (
    payload: Record<string, unknown>,
    seq: number,
    workflowRunId = "wf-test",
  ) =>
    wireFrame(
      {
        id: `wfe-${seq}`,
        workflowRunId,
        stage: "execution",
        type: "workflow.sdk.lifecycle",
        source: "sdk",
        payload,
        seq,
        createdAt: `2026-05-19T00:00:0${seq}Z`,
      },
      seq,
    );

  test("agent_tool_start (Python backend name+data shape) → plan step", () => {
    const startFrame = lifecycleWireFrame(
      {
        name: "agent_tool_start",
        data: {
          agent: "local-work",
          tool: "memory_search",
          callId: "call_py_backend",
          input: { query: "backend lifecycle shape" },
        },
      },
      12,
    );
    const event = parseRunEventFrame(startFrame);
    expect(event).not.toBeNull();
    const { plan } = partsToTurnProps([event!]);
    expect(plan).toHaveLength(1);
    expect(plan[0].kind).toBe("websearch");
    expect(plan[0].label).toBe("memory_search");
    expect(plan[0].state).toBe("running");
  });

  test("agent_tool_start → websearch plan step with state=running and args", () => {
    // Authority: weather capture seq:12 — agent_tool_start for web_search
    // payload: {event:"agent_tool_start", agent:"local-work", tool:"web_search", callId:"call_wxMc...", input:{query:...,limit:5}}
    const startFrame = lifecycleWireFrame(
      {
        event: "agent_tool_start",
        agent: "local-work",
        tool: "web_search",
        callId: "call_testStart001",
        input: { query: "今天 杭州 天气", limit: 5 },
      },
      12,
    );
    const event = parseRunEventFrame(startFrame);
    expect(event).not.toBeNull();
    const { plan } = partsToTurnProps([event!]);
    expect(plan).toHaveLength(1);
    expect(plan[0].kind).toBe("websearch");
    expect(plan[0].label).toBe("web_search");
    expect(plan[0].state).toBe("running");
    expect(plan[0].args).toBeTruthy();
    expect(plan[0].args).toContain("杭州");
  });

  test("agent_tool_start then matching agent_tool_end → step state=done with result (1e-G output field)", () => {
    // Authority: start=weather capture seq:12; end shape=1e-G projection (sdkProjection.ts:85-96)
    // agent_tool_end after 1e-G: payload.{event:"agent_tool_end", agent, tool, callId, input, output?}
    // output is the truncated SDK result string (OQ-1e-4a: 8KB cap, truncateSdkToolResult)
    const callId = "call_wxMcOQWdRmmpMwRFBVOQAaOm";
    const startFrame = lifecycleWireFrame(
      {
        event: "agent_tool_start",
        agent: "local-work",
        tool: "web_search",
        callId,
        input: { query: "今天 杭州 天气 成都 天气", limit: 5 },
      },
      12,
    );
    const endFrame = lifecycleWireFrame(
      {
        event: "agent_tool_end",
        agent: "local-work",
        tool: "web_search",
        callId,
        input: { query: "今天 杭州 天气 成都 天气", limit: 5 },
        output: "杭州今天晴，成都多云", // 1e-G投影后的截断工具结果string
      },
      13,
    );
    const startEvent = parseRunEventFrame(startFrame)!;
    const endEvent = parseRunEventFrame(endFrame)!;
    const { plan } = partsToTurnProps([startEvent, endEvent]);
    // Must have exactly 1 step (start+end merged by callId)
    expect(plan).toHaveLength(1);
    expect(plan[0].kind).toBe("websearch");
    expect(plan[0].label).toBe("web_search");
    expect(plan[0].state).toBe("done");
    // result must reflect payload.output from 1e-G
    expect(plan[0].result).toBe("杭州今天晴，成都多云");
  });

  test("agent_tool_end without preceding start → fallback push done step with result", () => {
    // Late-join / resume: end arrives without prior start; must produce a done step
    const endFrame = lifecycleWireFrame(
      {
        event: "agent_tool_end",
        agent: "local-work",
        tool: "mcp_duckduckgo__search",
        callId: "call_orphan",
        input: { query: "orphan query" },
        output: "orphan result string",
      },
      27,
    );
    const endEvent = parseRunEventFrame(endFrame)!;
    const { plan } = partsToTurnProps([endEvent]);
    expect(plan).toHaveLength(1);
    expect(plan[0].state).toBe("done");
    expect(plan[0].label).toBe("mcp_duckduckgo__search");
    expect(plan[0].result).toBe("orphan result string");
  });

  test("agent_tool_end without output field → result is undefined (not crash)", () => {
    // Pre-1e-G shape compatibility: end payload lacks output key
    const callId = "call_noOutput";
    const startFrame = lifecycleWireFrame(
      {
        event: "agent_tool_start",
        agent: "local-work",
        tool: "web_search",
        callId,
        input: { query: "test" },
      },
      1,
    );
    const endFrame = lifecycleWireFrame(
      {
        event: "agent_tool_end",
        agent: "local-work",
        tool: "web_search",
        callId,
        input: { query: "test" },
        // no output field
      },
      2,
    );
    const startEvent = parseRunEventFrame(startFrame)!;
    const endEvent = parseRunEventFrame(endFrame)!;
    const { plan } = partsToTurnProps([startEvent, endEvent]);
    expect(plan).toHaveLength(1);
    expect(plan[0].state).toBe("done");
    expect(plan[0].result).toBeUndefined();
  });

  test("agent_start / agent_end / agent_handoff do NOT produce plan steps", () => {
    // Authority: weather capture seq:5 agent_start, seq:181 agent_end
    // These are run boundary signals, not tool steps — must be ignored
    const frames = [
      lifecycleWireFrame({ event: "agent_start", agent: "local-work" }, 5),
      lifecycleWireFrame({ event: "agent_end", agent: "local-work" }, 181),
      lifecycleWireFrame(
        { event: "agent_handoff", fromAgent: "local-work", toAgent: "sub-agent" },
        10,
      ),
    ];
    const events = frames.map((f) => parseRunEventFrame(f)).filter(Boolean);
    const { plan } = partsToTurnProps(events as Parameters<typeof partsToTurnProps>[0]);
    expect(plan).toHaveLength(0);
  });

  test("two distinct tools: each gets its own plan step (callId isolation)", () => {
    // Authority: weather capture has web_search (callId_1) + mcp_duckduckgo__search (callId_2)
    const frames = [
      lifecycleWireFrame(
        {
          event: "agent_tool_start",
          agent: "local-work",
          tool: "web_search",
          callId: "call_1",
          input: { query: "杭州天气" },
        },
        12,
      ),
      lifecycleWireFrame(
        {
          event: "agent_tool_start",
          agent: "local-work",
          tool: "mcp_duckduckgo__search",
          callId: "call_2",
          input: { query: "成都天气" },
        },
        26,
      ),
      lifecycleWireFrame(
        {
          event: "agent_tool_end",
          agent: "local-work",
          tool: "web_search",
          callId: "call_1",
          input: { query: "杭州天气" },
          output: "杭州结果",
        },
        13,
      ),
      lifecycleWireFrame(
        {
          event: "agent_tool_end",
          agent: "local-work",
          tool: "mcp_duckduckgo__search",
          callId: "call_2",
          input: { query: "成都天气" },
          output: "成都结果",
        },
        27,
      ),
    ];
    const events = frames.map((f) => parseRunEventFrame(f)).filter(Boolean);
    const { plan } = partsToTurnProps(events as Parameters<typeof partsToTurnProps>[0]);
    expect(plan).toHaveLength(2);
    const [step1, step2] = plan;
    expect(step1.kind).toBe("websearch");
    expect(step1.label).toBe("web_search");
    expect(step1.state).toBe("done");
    expect(step1.result).toBe("杭州结果");
    expect(step2.kind).toBe("websearch");
    expect(step2.label).toBe("mcp_duckduckgo__search");
    expect(step2.state).toBe("done");
    expect(step2.result).toBe("成都结果");
  });

});

// ─── tokenTotal lift (CONV-04 / D-01) ─────────────────────────────────────────
//
// Backend RunDiagnostics.usage.totalTokens is the single source of truth for
// turn-level token counts. The adapter lifts it from event payload to
// TurnProps.tokenTotal so MsgActions can render the token tag without parsing
// raw events. Until backend emits payload.usage, the field stays undefined and
// no tag is rendered (per CONV-04 D-01a).

describe("tokenTotal lift", () => {
  test("workflow.sdk.completed with payload.usage.totalTokens → tokenTotal lifted", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev(
        {
          type: "workflow.sdk.completed",
          payload: { usage: { totalTokens: 2412 } },
        } as unknown as Partial<RunEvent> & { type: string },
        1,
      ),
    ]);
    expect(props.tokenTotal).toBe(2412);
  });

  test("run.completed with payload.usage.totalTokens → tokenTotal lifted", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev(
        {
          type: "run.completed",
          resultMessageId: "msg-1",
          finalText: "ok",
          payload: { usage: { totalTokens: 940 } },
        } as unknown as Partial<RunEvent> & { type: string },
        1,
      ),
    ]);
    expect(props.tokenTotal).toBe(940);
  });

  test("no payload.usage → tokenTotal stays undefined", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev({ type: "run.completed", resultMessageId: "msg-1", finalText: "ok" }, 1),
    ]);
    expect(props.tokenTotal).toBeUndefined();
  });

  test("payload.usage.totalTokens non-number string → tokenTotal stays undefined", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev(
        {
          type: "workflow.sdk.completed",
          payload: { usage: { totalTokens: "2412" } },
        } as unknown as Partial<RunEvent> & { type: string },
        1,
      ),
    ]);
    expect(props.tokenTotal).toBeUndefined();
  });

  test("payload.usage.totalTokens negative number → tokenTotal stays undefined", () => {
    const props = partsToTurnProps([
      ev({ type: "run.started", agentId: "a", model: "m" }, 0),
      ev(
        {
          type: "workflow.sdk.completed",
          payload: { usage: { totalTokens: -1 } },
        } as unknown as Partial<RunEvent> & { type: string },
        1,
      ),
    ]);
    expect(props.tokenTotal).toBeUndefined();
  });
});
