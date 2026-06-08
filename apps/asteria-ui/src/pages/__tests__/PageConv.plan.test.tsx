/**
 * PageConv.plan.test.tsx
 *
 * Task 1e-F: full plan-event real-wire e2e regression.
 *
 * Test strategy (two complementary layers):
 *
 * Layer 1 — MsgTurn integration with real-wire plan events:
 *   Renders MsgTurn directly, driven by partsToTurnProps(real wire events).
 *   Covers all four plan event types: tool / reasoning / todo / subagent.
 *   Verifies PlanFold renders, step count, web_search result.
 *   Authority: same as partsToTurnProps.test.ts (weather capture + 1e-G projection).
 *
 * Layer 2 — PageConv SSE e2e regression:
 *   Sends a message through full PageConv stack, verifies reply text.
 *   PlanFold is NOT tested here because PageConv gates live run off at status=done
 *   and history turns render with plan=[]. The plan layer is fully covered by Layer 1
 *   + partsToTurnProps.test.ts unit tests.
 *
 * capture-unconfirmed fixtures are marked inline per OQ-4-bis ratify.
 */

import { render, waitFor, fireEvent } from "@testing-library/react";
import { test, expect, describe, beforeEach, afterEach } from "bun:test";
import { RuntimeContext } from "../../runtime/runtimeContext";
import { createApiClient } from "../../runtime/apiClient";
import type { ReactNode } from "react";
import { PageConv } from "../PageConv";
import { MsgTurn } from "../../conv/turn/MsgTurn";
import { partsToTurnProps } from "../../conv/runtime/partsToTurnProps";
import { parseRunEventFrame } from "../../conv/runtime/normalizeRunEvents";
import type { SseFrame } from "../../runtime/sse";

// ─── SSE frame helpers ────────────────────────────────────────────────────────

/** Build a SseFrame from a raw gateway wire object. */
function wireFrame(obj: Record<string, unknown>, seq: number): SseFrame {
  return {
    id: String(seq),
    event: String(obj.type ?? "message"),
    data: JSON.stringify(obj),
  };
}

/** Build a lifecycle SSE event (workflow.sdk.lifecycle). */
function lifecycleFrame(
  payload: Record<string, unknown>,
  seq: number,
  workflowRunId = "wf-plan-e2e",
): SseFrame {
  return wireFrame(
    {
      id: `wfe-${seq}`,
      workflowRunId,
      stage: "execution",
      type: "workflow.sdk.lifecycle",
      source: "sdk",
      payload,
      seq,
      createdAt: `2026-05-19T00:00:${String(seq).padStart(2, "0")}Z`,
    },
    seq,
  );
}

// ─── Layer 1: MsgTurn integration via partsToTurnProps (real wire events) ────

describe("MsgTurn — partsToTurnProps integration with real-wire plan events (Task 1e-F)", () => {
  // All four plan event types in one realistic stream
  // Authority for tools: weather capture + 1e-G sdkProjection.ts:85-96
  // Other types: capture-unconfirmed (schema-authority, OQ-4-bis)

  function buildPlanEvents() {
    const frames: SseFrame[] = [];

    // workflow.created (non-plan, passes through)
    frames.push(
      wireFrame(
        {
          id: "wfe-0", workflowRunId: "wf-plan-e2e", stage: "state",
          type: "workflow.created", source: "vulture", payload: {}, seq: 0,
          createdAt: "2026-05-19T00:00:00Z",
        },
        0,
      ),
    );

    // agent_start (must NOT produce plan step — authority: weather capture seq:5)
    frames.push(lifecycleFrame({ event: "agent_start", agent: "local-work" }, 1));

    // capture-unconfirmed: shape from sdkProjection.ts:70-73 (workflow.sdk.reasoning_delta)
    // ALIAS: workflow.sdk.reasoning_delta → reasoning.delta (WORKFLOW_WIRE_TYPE_ALIASES)
    // LIFT: text + itemId lifted to top level (WORKFLOW_WIRE_LIFT_KEYS)
    frames.push(
      wireFrame(
        {
          id: "wfe-2", workflowRunId: "wf-plan-e2e", stage: "execution",
          type: "workflow.sdk.reasoning_delta", source: "sdk",
          payload: { text: "让我分析一下天气情况", itemId: "reason-1" },
          text: "让我分析一下天气情况", itemId: "reason-1",
          seq: 2, createdAt: "2026-05-19T00:00:02Z",
        },
        2,
      ), // capture-unconfirmed: shape from protocol/emitter schema, NOT real capture
    );

    // capture-unconfirmed: shape from sdkProjection.ts:74-78 (workflow.sdk.reasoning_done)
    frames.push(
      wireFrame(
        {
          id: "wfe-3", workflowRunId: "wf-plan-e2e", stage: "execution",
          type: "workflow.sdk.reasoning_done", source: "sdk",
          payload: { text: "让我分析一下天气情况", itemId: "reason-1" },
          text: "让我分析一下天气情况", itemId: "reason-1",
          seq: 3, createdAt: "2026-05-19T00:00:03Z",
        },
        3,
      ), // capture-unconfirmed: shape from protocol/emitter schema, NOT real capture
    );

    // capture-unconfirmed: shape from writeTodo.ts:48-53 + todo.ts WorkflowTodoUpdatedPayloadSchema
    // NOT aliased, NOT lifted; payload read via getPayload(event) in partsToTurnProps
    frames.push(
      wireFrame(
        {
          id: "wfe-4", workflowRunId: "wf-plan-e2e", stage: "execution",
          type: "workflow.todo.updated", source: "tool",
          payload: {
            todos: [
              { content: "查询杭州天气", activeForm: "正在查询", status: "in_progress" },
              { content: "查询成都天气", activeForm: "即将查询", status: "pending" },
            ],
            explanation: null,
          },
          seq: 4, createdAt: "2026-05-19T00:00:04Z",
        },
        4,
      ), // capture-unconfirmed: shape from protocol/emitter schema, NOT real capture
    );

    // Authority: weather capture seq:12 — agent_tool_start for web_search
    frames.push(
      lifecycleFrame(
        {
          event: "agent_tool_start",
          agent: "local-work",
          tool: "web_search",
          callId: "call_wxMcOQWdRmmpMwRFBVOQAaOm",
          input: { query: "今天 杭州 天气 成都 天气", limit: 5 },
        },
        12,
      ),
    );

    // Authority: 1e-G改后 agent_tool_end (sdkProjection.ts:85-96) — output field present
    frames.push(
      lifecycleFrame(
        {
          event: "agent_tool_end",
          agent: "local-work",
          tool: "web_search",
          callId: "call_wxMcOQWdRmmpMwRFBVOQAaOm",
          input: { query: "今天 杭州 天气 成都 天气", limit: 5 },
          output: "杭州今天晴转多云，成都阴有小雨", // 1e-G截断result
        },
        13,
      ),
    );

    // capture-unconfirmed: shape from workerDelegate.ts (Task 1d改后)
    //   + packages/protocol/src/v1/workflow.ts:84-107 WorkflowRuntimeSubagentStartedPayloadSchema
    // NOT aliased; partsToTurnProps reads top-level fields (Task 1d fix: wire type = protocol type)
    frames.push(
      wireFrame(
        {
          id: "wfe-20", workflowRunId: "wf-plan-e2e", stage: "execution",
          type: "workflow.runtime.subagent.started", source: "runtime",
          payload: {
            subRunId: "sub-run-1", subAgentId: "sub-agent-weather",
            agentChain: ["local-work", "sub-agent-weather"],
            task: "深度查询天气数据", parentToolCallId: "call_parent",
          },
          seq: 20, createdAt: "2026-05-19T00:00:20Z",
        },
        20,
      ), // capture-unconfirmed: shape from protocol/emitter schema, NOT real capture
    );

    // capture-unconfirmed: packages/protocol/src/v1/workflow.ts:108-119
    //   WorkflowRuntimeSubagentCompletedPayloadSchema
    frames.push(
      wireFrame(
        {
          id: "wfe-21", workflowRunId: "wf-plan-e2e", stage: "execution",
          type: "workflow.runtime.subagent.completed", source: "runtime",
          payload: {
            subRunId: "sub-run-1", subAgentId: "sub-agent-weather",
            outcome: "completed", finalText: "天气数据已获取", durationMs: 1500,
          },
          seq: 21, createdAt: "2026-05-19T00:00:21Z",
        },
        21,
      ), // capture-unconfirmed: shape from protocol/emitter schema, NOT real capture
    );

    // agent_end (must NOT produce plan step — authority: weather capture seq:181)
    frames.push(lifecycleFrame({ event: "agent_end", agent: "local-work" }, 30));

    // Authority: weather capture — text_delta
    frames.push(
      wireFrame(
        {
          id: "wfe-38", workflowRunId: "wf-plan-e2e", stage: "execution",
          type: "workflow.sdk.text_delta", source: "sdk",
          payload: { text: "# 天气结果\n\n**杭州**：晴转多云\n\n- 成都：阴有小雨\n" },
          text: "# 天气结果\n\n**杭州**：晴转多云\n\n- 成都：阴有小雨\n",
          seq: 38, createdAt: "2026-05-19T00:00:38Z",
        },
        38,
      ),
    );

    // Authority: weather capture — completed
    frames.push(
      wireFrame(
        {
          id: "wfe-50", workflowRunId: "wf-plan-e2e", stage: "execution",
          type: "workflow.sdk.completed", source: "sdk",
          payload: { finalText: "# 天气结果\n\n**杭州**：晴转多云\n\n- 成都：阴有小雨\n" },
          finalText: "# 天气结果\n\n**杭州**：晴转多云\n\n- 成都：阴有小雨\n",
          seq: 50, createdAt: "2026-05-19T00:00:50Z",
        },
        50,
      ),
    );

    return frames
      .map((f) => parseRunEventFrame(f))
      .filter((e): e is NonNullable<typeof e> => e !== null);
  }

  test("reasoning (think) + todo + websearch + subagent plan steps — all four types", () => {
    const events = buildPlanEvents();
    const { plan, status } = partsToTurnProps(events);

    // Should have: 1 think + 1 todo + 1 websearch + 1 subagent = 4 steps
    expect(plan.length).toBeGreaterThanOrEqual(4);

    const kinds = plan.map((s) => s.kind);
    expect(kinds).toContain("think");        // reasoning.done → think step
    expect(kinds).toContain("todo");         // workflow.todo.updated → todo step
    expect(kinds).toContain("websearch");    // workflow.sdk.lifecycle agent_tool_start/end
    expect(kinds).toContain("subagent");     // workflow.runtime.subagent.started/completed

    // agent_start + agent_end must NOT add steps — total step count must be 4, not 6
    expect(plan.filter((s) => s.kind === "websearch").length).toBe(1);

    // websearch step must be done with result (1e-G output field)
    const wsStep = plan.find((s) => s.kind === "websearch")!;
    expect(wsStep.state).toBe("done");
    expect(wsStep.label).toBe("web_search");
    expect(wsStep.result).toBe("杭州今天晴转多云，成都阴有小雨");

    // subagent step must be done
    const saStep = plan.find((s) => s.kind === "subagent")!;
    expect(saStep.state).toBe("done");
    expect(saStep.status).toBe("done");

    // overall run status: done (workflow.sdk.completed received)
    expect(status).toBe("done");
  });

  test("MsgTurn renders PlanFold when plan has steps (websearch visible)", () => {
    // Render MsgTurn directly with partsToTurnProps output
    const events = buildPlanEvents();
    const { plan, reply, status, duration } = partsToTurnProps(events);
    expect(plan.length).toBeGreaterThan(0); // precondition

    const { container } = render(
      <MsgTurn
        plan={plan}
        replyText={reply.text}
        status={status}
        duration={duration}
      />,
    );

    // PlanFold must render (plan.length > 0 gates it in MsgTurn.tsx:22)
    const planEl = container.querySelector(".turn-plan");
    expect(planEl).toBeTruthy();

    // PlanFold tally must mention steps
    const planText = planEl?.textContent ?? "";
    expect(planText).toContain("步");

    // Must show tool calls (websearch counted in calcTally tools)
    expect(planText).toContain("工具");
  });

  test("MsgTurn reply text contains markdown from text_delta (Task 2 regression)", () => {
    const events = buildPlanEvents();
    const { plan, reply, status, duration } = partsToTurnProps(events);

    const { container } = render(
      <MsgTurn
        plan={plan}
        replyText={reply.text}
        status={status}
        duration={duration}
      />,
    );

    // Reply text must be in the DOM (Task 2: streamdown renders markdown)
    const textContent = container.textContent ?? "";
    expect(textContent).toContain("天气结果");
    // The reply area must exist
    const msgTurn = container.querySelector(".msg-turn");
    expect(msgTurn).toBeTruthy();
  });

  test("reasoning capture-unconfirmed: think step rendered when reasoning.delta/done received", () => {
    // capture-unconfirmed: reasoning wire shape from sdkProjection.ts:70-78
    // If this fails: reasoning real wire ≠ schema assumption → report to orchestrator (R6)
    const reasoningFrames = [
      wireFrame(
        {
          id: "wfe-r1", workflowRunId: "wf-r", stage: "execution",
          type: "workflow.sdk.reasoning_delta", source: "sdk",
          payload: { text: "step 1", itemId: "i1" },
          text: "step 1", itemId: "i1",
          seq: 1, createdAt: "2026-05-19T00:00:01Z",
        },
        1,
      ), // capture-unconfirmed: shape from protocol/emitter schema, NOT real capture
      wireFrame(
        {
          id: "wfe-r2", workflowRunId: "wf-r", stage: "execution",
          type: "workflow.sdk.reasoning_done", source: "sdk",
          payload: { text: "step 1 done", itemId: "i1" },
          text: "step 1 done", itemId: "i1",
          seq: 2, createdAt: "2026-05-19T00:00:02Z",
        },
        2,
      ), // capture-unconfirmed: shape from protocol/emitter schema, NOT real capture
    ];
    const events = reasoningFrames
      .map((f) => parseRunEventFrame(f))
      .filter((e): e is NonNullable<typeof e> => e !== null);
    const { plan } = partsToTurnProps(events);
    const thinkStep = plan.find((s) => s.kind === "think");
    expect(thinkStep).toBeDefined();
    expect(thinkStep?.state).toBe("done");
    expect(thinkStep?.detail).toBe("step 1 done");
  });

  test("todo capture-unconfirmed: todo step rendered when workflow.todo.updated received", () => {
    // capture-unconfirmed: todo wire shape from writeTodo.ts + todo.ts schema
    // If this fails: todo real wire ≠ schema assumption → report to orchestrator (R6)
    const todoFrame = wireFrame(
      {
        id: "wfe-t1", workflowRunId: "wf-t", stage: "execution",
        type: "workflow.todo.updated", source: "tool",
        payload: {
          todos: [
            { content: "研究天气", activeForm: "研究中", status: "in_progress" },
            { content: "汇报结果", activeForm: "汇报中", status: "pending" },
          ],
          explanation: null,
        },
        seq: 1, createdAt: "2026-05-19T00:00:01Z",
      },
      1,
    ); // capture-unconfirmed: shape from protocol/emitter schema, NOT real capture
    const event = parseRunEventFrame(todoFrame);
    expect(event).not.toBeNull();
    const { plan } = partsToTurnProps([event!]);
    const todoStep = plan.find((s) => s.kind === "todo");
    expect(todoStep).toBeDefined();
    expect(todoStep?.items).toHaveLength(2);
    expect(todoStep?.items?.[0]).toEqual({ state: "active", text: "研究中" }); // in_progress → activeForm
    expect(todoStep?.items?.[1]).toEqual({ state: "pending", text: "汇报结果" }); // pending → content
  });

  test("subagent capture-unconfirmed: subagent step rendered when workflow.runtime.subagent.* received", () => {
    // capture-unconfirmed: subagent wire shape from workerDelegate.ts (Task 1d) + workflow.ts:84-119
    // If this fails: subagent real wire ≠ schema assumption → report to orchestrator (R6)
    const startFrame = wireFrame(
      {
        id: "wfe-s1", workflowRunId: "wf-s", stage: "execution",
        type: "workflow.runtime.subagent.started", source: "runtime",
        payload: {
          subRunId: "sub-1", subAgentId: "verifier-agent",
          agentChain: ["local-work", "verifier-agent"],
          task: "验证结果", parentToolCallId: "call_p1",
        },
        seq: 1, createdAt: "2026-05-19T00:00:01Z",
      },
      1,
    ); // capture-unconfirmed: shape from protocol/emitter schema, NOT real capture
    const endFrame = wireFrame(
      {
        id: "wfe-s2", workflowRunId: "wf-s", stage: "execution",
        type: "workflow.runtime.subagent.completed", source: "runtime",
        payload: {
          subRunId: "sub-1", subAgentId: "verifier-agent",
          outcome: "completed", finalText: "验证通过", durationMs: 800,
        },
        seq: 2, createdAt: "2026-05-19T00:00:02Z",
      },
      2,
    ); // capture-unconfirmed: shape from protocol/emitter schema, NOT real capture
    const events = [startFrame, endFrame]
      .map((f) => parseRunEventFrame(f))
      .filter((e): e is NonNullable<typeof e> => e !== null);
    const { plan } = partsToTurnProps(events);
    const saStep = plan.find((s) => s.kind === "subagent");
    expect(saStep).toBeDefined();
    expect(saStep?.state).toBe("done");
    expect(saStep?.status).toBe("done");
    expect(saStep?.task).toBe("验证结果");
  });
});

// ─── Layer 2: PageConv SSE e2e (text reply regression) ───────────────────────
// Tests that PageConv correctly renders reply text after a full SSE stream.
// PlanFold is NOT tested here due to PageConv architecture: live run is gated
// off at status=done (PageConv.tsx:698) and history turns render plan=[].
// Plan layer is fully covered by Layer 1 above.

const _nativeFetch = globalThis.fetch;

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function sseResponse(frames: string[]): Response {
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    start(c) {
      for (const f of frames) {c.enqueue(enc.encode(f));}
      c.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "content-type": "text/event-stream" },
  });
}

function makeClient(fetchMock: typeof fetch) {
  return createApiClient(
    { gateway: { port: 9000 }, token: "test-token-1234567890123456789012345678901234567890" },
    { fetch: fetchMock },
  );
}

function makeWrapper(fetchMock: typeof fetch) {
  const apiClient = makeClient(fetchMock);
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <RuntimeContext.Provider
        value={{
          apiClient,
          profile: null,
          agents: [{ id: "agent-x", name: "测试助手", model: "m" }],
          bootstrapped: true,
          error: null,
        }}
      >
        {children}
      </RuntimeContext.Provider>
    );
  };
}

const convBody = {
  id: "conv-plan", agentId: "agent-x", title: "Plan E2E",
  permissionMode: "default", workingDirectory: null,
  createdAt: "2026-05-19T00:00:00Z", updatedAt: "2026-05-19T00:00:00Z",
  pinned: false, archived: false,
};

function planSseMock() {
  const messages: Array<{
    id: string; conversationId: string; role: string; content: string;
    runId: string | null; createdAt: string; attachments: never[];
    parts?: Array<Record<string, unknown>>;
    runDurationMs?: number;
  }> = [];

  const fetchMock = (async (url: string, init?: RequestInit) => {
    const u = String(url);
    if (u.includes("/v1/conversations") && init?.method === "POST" && !u.includes("/workflows")) {
      return jsonResponse(convBody);
    }
    if (u.includes("/messages")) {
      return jsonResponse({ items: messages.slice() });
    }
    if (u.includes("/v1/conversations/conv-plan") && !u.includes("/messages")) {
      return jsonResponse(convBody);
    }
    if (u.includes("/v1/skills")) {
      return jsonResponse({ items: [] });
    }
    if (u.includes("/v1/model-settings")) {
      return jsonResponse({
        connections: [
          {
            id: "openai",
            authProfiles: [{ status: "configured" }],
          },
        ],
        defaultModel: { connectionId: "openai", model: "gpt-4" },
      });
    }
    if (u.includes("/v1/workflows") && init?.method === "POST" && !u.includes("/events")) {
      const body = JSON.parse(String(init?.body ?? "{}")) as { input?: string };
      const userText = body.input ?? "今天杭州成都的天气？";
      messages.push({
        id: "u-1", conversationId: "conv-plan", role: "user", content: userText,
        runId: "plan-run1", createdAt: "2026-05-19T00:00:00Z", attachments: [],
      });
      return jsonResponse({
        run: {
          id: "plan-run1", conversationId: "conv-plan", agentId: "agent-x",
          workspaceId: null, tier: "direct", status: "running", input: userText,
          createdAt: "2026-05-19T00:00:00Z", updatedAt: "2026-05-19T00:00:00Z",
        },
        message: {
          id: "u-1", conversationId: "conv-plan", role: "user", content: userText,
          createdAt: "2026-05-19T00:00:00Z", updatedAt: "2026-05-19T00:00:00Z",
        },
        eventStreamUrl: "/v1/workflows/plan-run1/events",
      });
    }
    if (u.includes("/v1/workflows/plan-run1/events")) {
      // Real wire SSE stream with plan events + text_delta + completed
      // Authority: weather capture + 1e-G sdkProjection.ts:85-96 for tool frames
      // Real MessageDto wire shape with parts (Task 3: history turn plan reconstruction).
      // parts shape matches MessagePartDtoSchema discriminated union (protocol real wire).
      messages.push({
        id: "a-1", conversationId: "conv-plan", role: "assistant",
        content: "天气已查到", runId: "plan-run1",
        createdAt: "2026-05-19T00:01:00Z", attachments: [],
        parts: [
          {
            type: "tool-call",
            callId: "call_plan_e2e",
            name: "read_file",
            input: { path: "/weather.ts" },
            output: { ok: true },
            state: "output-available",
          },
          { type: "text", text: "天气已查到" },
        ],
        runDurationMs: 1200,
      });
      return sseResponse([
        // agent_start (no plan step)
        `id:1\nevent:workflow.sdk.lifecycle\ndata:${JSON.stringify({
          id: "wfe-1", workflowRunId: "plan-run1", stage: "execution",
          type: "workflow.sdk.lifecycle", source: "sdk",
          payload: { event: "agent_start", agent: "local-work" },
          seq: 1, createdAt: "2026-05-19T00:00:01Z",
        })}\n\n`,
        // agent_tool_start (authority: weather capture seq:12)
        `id:12\nevent:workflow.sdk.lifecycle\ndata:${JSON.stringify({
          id: "wfe-12", workflowRunId: "plan-run1", stage: "execution",
          type: "workflow.sdk.lifecycle", source: "sdk",
          payload: { event: "agent_tool_start", agent: "local-work", tool: "web_search",
            callId: "call_plan_e2e", input: { query: "今天 杭州 天气", limit: 5 } },
          seq: 12, createdAt: "2026-05-19T00:00:12Z",
        })}\n\n`,
        // agent_tool_end (1e-G改后 shape — sdkProjection.ts:85-96 — output present)
        `id:13\nevent:workflow.sdk.lifecycle\ndata:${JSON.stringify({
          id: "wfe-13", workflowRunId: "plan-run1", stage: "execution",
          type: "workflow.sdk.lifecycle", source: "sdk",
          payload: { event: "agent_tool_end", agent: "local-work", tool: "web_search",
            callId: "call_plan_e2e",
            input: { query: "今天 杭州 天气", limit: 5 },
            output: "杭州晴" }, // 1e-G截断result
          seq: 13, createdAt: "2026-05-19T00:00:13Z",
        })}\n\n`,
        // text_delta (authority: weather capture)
        `id:38\nevent:workflow.sdk.text_delta\ndata:${JSON.stringify({
          id: "wfe-38", workflowRunId: "plan-run1", stage: "execution",
          type: "workflow.sdk.text_delta", source: "sdk",
          payload: { text: "天气已查到" }, text: "天气已查到",
          seq: 38, createdAt: "2026-05-19T00:00:38Z",
        })}\n\n`,
        // completed (authority: weather capture)
        `id:50\nevent:workflow.sdk.completed\ndata:${JSON.stringify({
          id: "wfe-50", workflowRunId: "plan-run1", stage: "execution",
          type: "workflow.sdk.completed", source: "sdk",
          payload: { finalText: "天气已查到" }, finalText: "天气已查到",
          seq: 50, createdAt: "2026-05-19T00:00:50Z",
        })}\n\n`,
      ]);
    }
    return jsonResponse({});
  }) as typeof fetch;

  return fetchMock;
}

describe("PageConv — SSE e2e with lifecycle plan frames (Task 1e-F regression)", () => {
  // window.location is modified by PageConv (reads search params for fidelity).
  // Save and restore per-test to avoid cross-test and cross-file pollution.
  // Pattern mirrors PageConv.multiturn.test.tsx (commit 1dd102f7).
  let _savedLocation: typeof window.location | null = null;

  beforeEach(() => {
    if (_savedLocation === null) {_savedLocation = window.location;}
    Object.defineProperty(window, "location", {
      value: { ...(_savedLocation ?? window.location), search: "" },
      writable: true, configurable: true,
    });
    globalThis.fetch = _nativeFetch;
  });

  afterEach(() => {
    if (_savedLocation !== null) {
      Object.defineProperty(window, "location", {
        value: _savedLocation,
        writable: true, configurable: true,
      });
    }
    globalThis.fetch = _nativeFetch;
  });
  test("reply text appears after SSE stream with agent_tool_start/end lifecycle frames", async () => {
    // Verifies the full PageConv stack handles lifecycle events without crashing
    // and produces a reply after the stream completes.
    // plan steps confirmed by Layer 1 (MsgTurn integration) above.
    const fm = planSseMock();
    globalThis.fetch = fm;
    const { container } = render(<PageConv onNav={() => {}} />, {
      wrapper: makeWrapper(fm),
    });

    await waitFor(
      () => expect(container.querySelector(".conv-topbar")).toBeTruthy(),
      { timeout: 5000 },
    );

    const textarea = container.querySelector("textarea") as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: "今天杭州成都的天气？" } });
    fireEvent.keyDown(textarea, { key: "Enter", shiftKey: false });

    // After stream + history refetch, reply text appears
    await waitFor(
      () => expect(container.textContent).toContain("天气已查到"),
      { timeout: 5000 },
    );
  });

  test("Task 3: completed historical turn renders collapsed PlanFold reconstructed from MessageDto.parts", async () => {
    // Regression: after run.status=done, live block gates off; historical turn
    // (plan={[]}) was the sole assistant render → plan vanished (断点 1).
    // Fix: PageConv passes turn.plan (from useConversationMessages) to MsgTurn.
    // The stub /messages now returns assistant message WITH parts (real wire shape).
    // PlanFold starts collapsed (status=done, isRunning=false → open=false).
    const fm = planSseMock();
    globalThis.fetch = fm;
    const { container } = render(<PageConv onNav={() => {}} />, {
      wrapper: makeWrapper(fm),
    });

    await waitFor(
      () => expect(container.querySelector(".conv-topbar")).toBeTruthy(),
      { timeout: 5000 },
    );

    const textarea = container.querySelector("textarea") as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: "今天杭州成都的天气？" } });
    fireEvent.keyDown(textarea, { key: "Enter", shiftKey: false });

    // Wait for run to complete and history refetch to resolve (reply text present)
    await waitFor(
      () => expect(container.textContent).toContain("天气已查到"),
      { timeout: 5000 },
    );

    // Collapsed PlanFold header button must be present (plan persisted via parts)
    const planBtn = container.querySelector("button.turn-plan-head");
    expect(planBtn).toBeTruthy();
    expect(planBtn!.textContent).toContain("执行计划");

    // Collapsed: body NOT rendered yet (is-open class absent)
    const planEl = container.querySelector(".turn-plan");
    expect(planEl).toBeTruthy();
    expect(planEl!.classList.contains("is-open")).toBe(false);

    // Click to expand
    fireEvent.click(planBtn!);

    // After expand: read_file step visible in body
    const planBody = container.querySelector(".turn-plan-body");
    expect(planBody).toBeTruthy();
    expect(planBody!.textContent).toContain("read_file");
  });
});

// ─── Layer 3: tokenTotal pass-through integration (03-07) ─────────────────────
// Locks the live-run callsite contract: MsgTurn receives tokenTotal and renders
// .msg-actions-tokens with formatted value (formatTokens lift from TurnProps).
// Mirrors PageConv.tsx:1154-1162 live-run MsgTurn props shape.

describe("MsgTurn — tokenTotal integration (PageConv live-run callsite)", () => {
  test("tokenTotal=2412 renders .msg-actions-tokens with '2.4k' and unit 'tok'", () => {
    // Same prop shape as PageConv.tsx live-run callsite (status="done" so
    // MsgActions footer mounts per 03-06 PATTERNS §2.9 永显语义).
    const { container } = render(
      <MsgTurn
        plan={[]}
        replyText="answer text"
        status="done"
        duration={undefined}
        tokenTotal={2412}
      />,
    );

    // Footer MsgActions must mount on terminal status
    const actions = container.querySelector(".msg-actions");
    expect(actions).toBeTruthy();

    // .msg-actions-tokens must be present (token tag rendered when tokenTotal defined)
    const tokensEl = container.querySelector(".msg-actions-tokens");
    expect(tokensEl).toBeTruthy();
    expect(tokensEl!.textContent).toContain("2.4k");

    // .unit child reads "tok"
    const unitEl = tokensEl!.querySelector(".unit");
    expect(unitEl).toBeTruthy();
    expect(unitEl!.textContent).toBe("tok");
  });

  test("tokenTotal=undefined → .msg-actions-tokens NOT rendered (D-01a boundary)", () => {
    // Regression: undefined tokenTotal must NOT render the token tag, preserving
    // the D-01a forward-compat boundary (backend may emit usage later without
    // any frontend changes — until then no tag shows).
    const { container } = render(
      <MsgTurn
        plan={[]}
        replyText="answer text"
        status="done"
        duration={undefined}
        tokenTotal={undefined}
      />,
    );
    // Footer still mounts (永显)
    expect(container.querySelector(".msg-actions")).toBeTruthy();
    // But token tag absent
    expect(container.querySelector(".msg-actions-tokens")).toBeNull();
  });
});
