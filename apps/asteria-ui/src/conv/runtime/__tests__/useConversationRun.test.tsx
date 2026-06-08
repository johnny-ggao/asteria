/**
 * useConversationRun.test.tsx
 *
 * Mock-SSE fixture tests — the runtime-proof gate for S10c.
 *
 * Uses injected fetch returning a ReadableStream SSE response.
 * Pattern from apps/desktop-ui/src/api/sse.test.ts makeStreamResponse.
 * No live gateway, no LLM — deterministic.
 */

import { renderHook, act, waitFor } from "@testing-library/react";
import { test, expect, describe } from "bun:test";
import { useConversationRun } from "../useConversationRun";
import { createApiClient } from "../../../runtime/apiClient";
import type { ApiClient } from "../../../runtime/apiClient";

// ─── SSE fixture helpers ──────────────────────────────────────────────────────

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

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

/**
 * Build a CreateWorkflowChatResponse-shaped mock body.
 * Shape: { run: { id }, message: { id, ... }, eventStreamUrl }
 */
function workflowResponse(runId: string): Response {
  return jsonResponse({
    run: {
      id: runId,
      conversationId: "c-demo",
      agentId: "agent-1",
      workspaceId: null,
      tier: "direct",
      status: "running",
      input: "demo",
      createdAt: "2026-05-18T00:00:00Z",
      updatedAt: "2026-05-18T00:00:00Z",
    },
    message: {
      id: "msg-1",
      conversationId: "c-demo",
      role: "user",
      content: "demo",
      createdAt: "2026-05-18T00:00:00Z",
      updatedAt: "2026-05-18T00:00:00Z",
    },
    eventStreamUrl: `/v1/workflows/${runId}/events`,
  });
}

/** Build an ApiClient backed by the injected fetch mock. */
function makeClient(fetchMock: typeof fetch): ApiClient {
  return createApiClient(
    { gateway: { port: 9000 }, token: "test-token-1234567890123456789012345678901234567890" },
    { fetch: fetchMock },
  );
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("useConversationRun", () => {
  test("streams a full run through the adapter into turn props", async () => {
    const fetchMock = (async (url: string) =>
      String(url).includes("/events")
        ? sseResponse([
            'id: 0\nevent: message\ndata: {"type":"run.started","runId":"r1","seq":0,"createdAt":"2026-05-18T00:00:00Z","agentId":"a","model":"m"}\n\n',
            'id: 1\nevent: message\ndata: {"type":"text.delta","runId":"r1","seq":1,"createdAt":"2026-05-18T00:00:01Z","text":"完成了"}\n\n',
            'id: 2\nevent: message\ndata: {"type":"run.completed","runId":"r1","seq":2,"createdAt":"2026-05-18T00:00:02Z"}\n\n',
          ])
        : workflowResponse("r1")
    ) as typeof fetch;

    const { result } = renderHook(() =>
      useConversationRun({
        apiClient: makeClient(fetchMock),
        conversationId: "c1",
        agentId: "agent-1",
        fetch: fetchMock,
      }),
    );

    act(() => {
      result.current.send("开始任务");
    });

    await waitFor(() => expect(result.current.turn.status).toBe("done"), { timeout: 5000 });
    expect(result.current.turn.reply.text).toContain("完成了");
  });

  test("run with tool step produces tool in plan", async () => {
    const fetchMock = (async (url: string) =>
      String(url).includes("/events")
        ? sseResponse([
            'id: 0\nevent: message\ndata: {"type":"run.started","runId":"r2","seq":0,"createdAt":"2026-05-18T00:00:00Z","agentId":"a","model":"m"}\n\n',
            'id: 1\nevent: message\ndata: {"type":"tool.planned","runId":"r2","seq":1,"createdAt":"2026-05-18T00:00:01Z","callId":"c1","tool":"readFile","input":{"path":"foo.ts"}}\n\n',
            'id: 2\nevent: message\ndata: {"type":"tool.started","runId":"r2","seq":2,"createdAt":"2026-05-18T00:00:02Z","callId":"c1"}\n\n',
            'id: 3\nevent: message\ndata: {"type":"tool.completed","runId":"r2","seq":3,"createdAt":"2026-05-18T00:00:03Z","callId":"c1","output":"contents"}\n\n',
            'id: 4\nevent: message\ndata: {"type":"text.delta","runId":"r2","seq":4,"createdAt":"2026-05-18T00:00:04Z","text":"分析完成"}\n\n',
            'id: 5\nevent: message\ndata: {"type":"run.completed","runId":"r2","seq":5,"createdAt":"2026-05-18T00:00:05Z"}\n\n',
          ])
        : workflowResponse("r2")
    ) as typeof fetch;

    const { result } = renderHook(() =>
      useConversationRun({
        apiClient: makeClient(fetchMock),
        conversationId: "c2",
        agentId: "agent-1",
        fetch: fetchMock,
      }),
    );

    act(() => {
      result.current.send("分析文件");
    });

    await waitFor(() => expect(result.current.turn.status).toBe("done"), { timeout: 5000 });
    expect(result.current.turn.plan.map((s) => s.kind)).toContain("tool");
    expect(result.current.turn.reply.text).toContain("分析完成");
  });

  test("run.failed produces error status", async () => {
    const fetchMock = (async (url: string) =>
      String(url).includes("/events")
        ? sseResponse([
            'id: 0\nevent: message\ndata: {"type":"run.started","runId":"r3","seq":0,"createdAt":"2026-05-18T00:00:00Z","agentId":"a","model":"m"}\n\n',
            'id: 1\nevent: message\ndata: {"type":"run.failed","runId":"r3","seq":1,"createdAt":"2026-05-18T00:00:01Z","error":{"code":"internal","message":"boom"}}\n\n',
          ])
        : workflowResponse("r3")
    ) as typeof fetch;

    const { result } = renderHook(() =>
      useConversationRun({
        apiClient: makeClient(fetchMock),
        conversationId: "c3",
        agentId: "agent-1",
        fetch: fetchMock,
      }),
    );

    act(() => {
      result.current.send("触发失败");
    });

    await waitFor(() => expect(result.current.turn.status).toBe("error"), { timeout: 5000 });
  });

  test("status starts as running while SSE is in-flight", async () => {
    let resolveStream!: () => void;
    const streamDone = new Promise<void>((r) => {
      resolveStream = r;
    });

    const fetchMock = (async (url: string) => {
      if (String(url).includes("/events")) {
        const enc = new TextEncoder();
        const stream = new ReadableStream({
          async start(c) {
            c.enqueue(
              enc.encode(
                'id: 0\nevent: message\ndata: {"type":"run.started","runId":"r4","seq":0,"createdAt":"2026-05-18T00:00:00Z","agentId":"a","model":"m"}\n\n',
              ),
            );
            await streamDone;
            c.close();
          },
        });
        return new Response(stream, {
          status: 200,
          headers: { "content-type": "text/event-stream" },
        });
      }
      return workflowResponse("r4");
    }) as typeof fetch;

    const { result, unmount } = renderHook(() =>
      useConversationRun({
        apiClient: makeClient(fetchMock),
        conversationId: "c4",
        agentId: "agent-1",
        fetch: fetchMock,
      }),
    );

    act(() => {
      result.current.send("开始");
    });

    // After run.started, status should be running (in-flight)
    await waitFor(() => expect(result.current.status).toBe("streaming"), { timeout: 5000 });
    // turn.status is "running" (from partsToTurnProps with only run.started)
    expect(result.current.turn.status).toBe("running");

    resolveStream();
    unmount();
  });

  test("abort() cancels the stream and sets status to aborted", async () => {
    const fetchMock = (async (url: string) => {
      if (String(url).includes("/events")) {
        const enc = new TextEncoder();
        const stream = new ReadableStream({
          async start(c) {
            c.enqueue(
              enc.encode(
                'id: 0\nevent: message\ndata: {"type":"run.started","runId":"r5","seq":0,"createdAt":"2026-05-18T00:00:00Z","agentId":"a","model":"m"}\n\n',
              ),
            );
            await new Promise((r) => setTimeout(r, 30000));
            c.close();
          },
        });
        return new Response(stream, {
          status: 200,
          headers: { "content-type": "text/event-stream" },
        });
      }
      return workflowResponse("r5");
    }) as typeof fetch;

    const { result } = renderHook(() =>
      useConversationRun({
        apiClient: makeClient(fetchMock),
        conversationId: "c5",
        agentId: "agent-1",
        fetch: fetchMock,
      }),
    );

    act(() => {
      result.current.send("开始长任务");
    });

    await waitFor(() => expect(result.current.status).toBe("streaming"), { timeout: 5000 });

    act(() => {
      result.current.abort();
    });

    await waitFor(() => expect(result.current.status).toBe("aborted"), { timeout: 5000 });
  });

  test("send() with message triggers workflow creation via POST /v1/workflows", async () => {
    const postCalls: string[] = [];
    const fetchMock = (async (url: string, init?: RequestInit) => {
      if (String(url).includes("/events")) {
        return sseResponse([
          'id: 0\nevent: message\ndata: {"type":"run.started","runId":"r6","seq":0,"createdAt":"2026-05-18T00:00:00Z","agentId":"a","model":"m"}\n\n',
          'id: 1\nevent: message\ndata: {"type":"run.completed","runId":"r6","seq":1,"createdAt":"2026-05-18T00:00:01Z"}\n\n',
        ]);
      }
      if (init?.method === "POST" && String(url).includes("/v1/workflows")) {
        postCalls.push("POST /v1/workflows");
        return workflowResponse("r6");
      }
      return jsonResponse({});
    }) as typeof fetch;

    const { result } = renderHook(() =>
      useConversationRun({
        apiClient: makeClient(fetchMock),
        conversationId: "c6",
        agentId: "agent-1",
        fetch: fetchMock,
      }),
    );

    act(() => {
      result.current.send("开始工作流");
    });

    await waitFor(() => expect(result.current.turn.status).toBe("done"), { timeout: 5000 });
    expect(postCalls).toContain("POST /v1/workflows");
  });

  test("REAL WIRE: workflow.sdk.text_delta payload accumulates reply, completed → done (no infinite spinner)", async () => {
    // T3-1 end-to-end: real gateway SSE frame shapes (workflowRunId, payload-nested text).
    // Before T1 fix: reply.text would stay "" → infinite "正在生成回复" spinner.
    // After T1 lift: payload.text promoted top-level → reply accumulates correctly.
    const sse = [
      `id:0\nevent:workflow.created\ndata:${JSON.stringify({ type: "workflow.created", workflowRunId: "wr1", stage: "state", source: "vulture", payload: {}, seq: 0, createdAt: "2026-05-19T00:00:00Z" })}\n\n`,
      `id:4\nevent:workflow.sdk.text_delta\ndata:${JSON.stringify({ type: "workflow.sdk.text_delta", workflowRunId: "wr1", stage: "execution", source: "sdk", payload: { text: "你好" }, seq: 4, createdAt: "2026-05-19T00:00:04Z" })}\n\n`,
      `id:5\nevent:workflow.sdk.text_delta\ndata:${JSON.stringify({ type: "workflow.sdk.text_delta", workflowRunId: "wr1", stage: "execution", source: "sdk", payload: { text: "，再见" }, seq: 5, createdAt: "2026-05-19T00:00:05Z" })}\n\n`,
      `id:8\nevent:workflow.sdk.completed\ndata:${JSON.stringify({ type: "workflow.sdk.completed", workflowRunId: "wr1", stage: "execution", source: "sdk", payload: { finalText: "你好，再见" }, seq: 8, createdAt: "2026-05-19T00:00:08Z" })}\n\n`,
    ];

    const fetchMock = (async (url: string) =>
      String(url).includes("/events")
        ? sseResponse(sse)
        : workflowResponse("wr1")
    ) as typeof fetch;

    const { result } = renderHook(() =>
      useConversationRun({
        apiClient: makeClient(fetchMock),
        conversationId: "c-wire1",
        agentId: "agent-1",
        fetch: fetchMock,
      }),
    );

    act(() => {
      result.current.send("hi");
    });

    await waitFor(() => expect(result.current.status).toBe("done"), { timeout: 5000 });
    // Primary assertion: reply text must NOT be empty (was the "infinite spinner" bug)
    expect(result.current.turn.reply.text).toBe("你好，再见");
    expect(result.current.turn.status).toBe("done");
  });

  test("REAL WIRE: zero text_delta, completed.finalText used as reply (C-2 defense)", async () => {
    // C-2: even when no text_delta frames arrive, completed.finalText becomes reply.
    const sse = [
      `id:0\nevent:workflow.created\ndata:${JSON.stringify({ type: "workflow.created", workflowRunId: "wr2", stage: "state", source: "vulture", payload: {}, seq: 0, createdAt: "2026-05-19T00:00:00Z" })}\n\n`,
      `id:1\nevent:workflow.sdk.completed\ndata:${JSON.stringify({ type: "workflow.sdk.completed", workflowRunId: "wr2", stage: "execution", source: "sdk", payload: { finalText: "仅完成文字" }, seq: 1, createdAt: "2026-05-19T00:00:01Z" })}\n\n`,
    ];

    const fetchMock = (async (url: string) =>
      String(url).includes("/events")
        ? sseResponse(sse)
        : workflowResponse("wr2")
    ) as typeof fetch;

    const { result } = renderHook(() =>
      useConversationRun({
        apiClient: makeClient(fetchMock),
        conversationId: "c-wire2",
        agentId: "agent-1",
        fetch: fetchMock,
      }),
    );

    act(() => {
      result.current.send("hi");
    });

    await waitFor(() => expect(result.current.status).toBe("done"), { timeout: 5000 });
    expect(result.current.turn.reply.text).toBe("仅完成文字");
    expect(result.current.turn.status).toBe("done");
  });

  test("send() includes agentId in the POST /v1/workflows body", async () => {
    let captured: Record<string, unknown> | null = null;
    const fetchMock = (async (url: string, init?: RequestInit) => {
      if (String(url).includes("/v1/workflows") && !String(url).includes("/events")) {
        captured = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        return workflowResponse("r7");
      }
      return sseResponse([
        'id: 0\nevent: message\ndata: {"type":"run.started","runId":"r7","seq":0,"createdAt":"2026-05-18T00:00:00Z","agentId":"a","model":"m"}\n\n',
        'id: 1\nevent: message\ndata: {"type":"run.completed","runId":"r7","seq":1,"createdAt":"2026-05-18T00:00:01Z"}\n\n',
      ]);
    }) as typeof fetch;

    const { result } = renderHook(() =>
      useConversationRun({
        apiClient: makeClient(fetchMock),
        conversationId: "c7",
        agentId: "agent-1",
        fetch: fetchMock,
      }),
    );
    act(() => {
      result.current.send("开始任务");
    });
    await waitFor(() => expect(result.current.turn.status).toBe("done"), { timeout: 5000 });
    expect(captured).toMatchObject({ conversationId: "c7", agentId: "agent-1", input: "开始任务" });
  });

  test("BUG2 REGRESSION: a second send() after the first run completes starts a new run", async () => {
    const posts: string[] = [];
    // Separate counter per run: POST increments runSeq BEFORE returning;
    // SSE is keyed by runId from the URL so each SSE response is deterministic.
    let runSeq = 0;
    const fetchMock = (async (url: string, init?: RequestInit) => {
      const u = String(url);
      if (u.includes("/events")) {
        // Extract run index from the runId in the URL (r0, r1, ...)
        const rid = u.match(/workflows\/(r\d+)\/events/)?.[1] ?? "r0";
        const idx = rid.replace("r", "");
        return sseResponse([
          `id:0\nevent:message\ndata:${JSON.stringify({ type: "run.started", runId: rid, seq: 0, createdAt: "2026-05-19T00:00:00Z", agentId: "a", model: "m" })}\n\n`,
          `id:1\nevent:message\ndata:${JSON.stringify({ type: "text.delta", runId: rid, seq: 1, createdAt: "2026-05-19T00:00:01Z", text: "回复" + idx })}\n\n`,
          `id:2\nevent:message\ndata:${JSON.stringify({ type: "run.completed", runId: rid, seq: 2, createdAt: "2026-05-19T00:00:02Z" })}\n\n`,
        ]);
      }
      if (init?.method === "POST" && u.includes("/v1/workflows")) {
        posts.push("POST");
        const rid = "r" + runSeq;
        runSeq += 1;
        return workflowResponse(rid);
      }
      return jsonResponse({});
    }) as typeof fetch;

    const { result } = renderHook(() =>
      useConversationRun({
        apiClient: makeClient(fetchMock),
        conversationId: "c-bug2",
        agentId: "agent-1",
        fetch: fetchMock,
      }),
    );

    act(() => result.current.send("第一条"));
    await waitFor(() => expect(result.current.turn.status).toBe("done"), { timeout: 5000 });
    expect(result.current.turn.reply.text).toContain("回复0");
    expect(posts.length).toBe(1);

    // Second send AFTER terminal — must NOT be a no-op.
    act(() => result.current.send("第二条"));
    await waitFor(() => expect(result.current.turn.reply.text).toContain("回复1"), { timeout: 5000 });
    expect(result.current.turn.status).toBe("done");
    expect(posts.length).toBe(2); // proves a second workflow run was actually created
  });

  // ── REAL BACKEND CONTRACT regression (send-no-response) ─────────────────────
  // The Python backend's POST /v1/workflows returns the WorkflowCreatedPayload
  // shape { runId, classification } (camelCase via model_dump(by_alias=True)),
  // NOT the legacy Bun gateway { run: { id }, ... } shape that workflowResponse()
  // mocks above. send() previously read only workflow.run.id, so against the real
  // wire runId was undefined → silent dead run ("发送无响应"). These tests use the
  // REAL create-response shape (not a hand-shaped fixture) so the contract drift
  // cannot be masked again. See .planning/debug/send-no-response.md.

  /** Build the REAL Python /v1/workflows create response: { runId, classification }. */
  function pythonWorkflowCreatedResponse(runId: string): Response {
    return jsonResponse({
      runId,
      classification: { tier: "direct", reasons: ["tier_hint"], safetyOverrides: [] },
    });
  }

  test("REAL BACKEND: Python { runId } create shape streams a run to done", async () => {
    const fetchMock = (async (url: string, init?: RequestInit) => {
      const u = String(url);
      if (u.includes("/events")) {
        return sseResponse([
          'id: 0\nevent: message\ndata: {"type":"run.started","runId":"wfrun-abc","seq":0,"createdAt":"2026-05-21T00:00:00Z","agentId":"a","model":"m"}\n\n',
          'id: 1\nevent: message\ndata: {"type":"text.delta","runId":"wfrun-abc","seq":1,"createdAt":"2026-05-21T00:00:01Z","text":"真实后端响应"}\n\n',
          'id: 2\nevent: message\ndata: {"type":"run.completed","runId":"wfrun-abc","seq":2,"createdAt":"2026-05-21T00:00:02Z"}\n\n',
        ]);
      }
      if (init?.method === "POST" && u.includes("/v1/workflows")) {
        return pythonWorkflowCreatedResponse("wfrun-abc");
      }
      return jsonResponse({});
    }) as typeof fetch;

    const { result } = renderHook(() =>
      useConversationRun({
        apiClient: makeClient(fetchMock),
        conversationId: "conv-real-1",
        agentId: "agent-1",
        fetch: fetchMock,
      }),
    );

    act(() => {
      result.current.send("发送给真实后端");
    });

    // Regression: with the real { runId } shape the SSE URL must resolve to
    // /v1/workflows/wfrun-abc/events and the run must reach done — proving the
    // run is no longer dead. Before the fix this stayed "connecting"/errored.
    await waitFor(() => expect(result.current.turn.status).toBe("done"), { timeout: 5000 });
    expect(result.current.turn.reply.text).toContain("真实后端响应");
    expect(result.current.status).toBe("done");
  });

  test("REAL BACKEND: missing runId in create response surfaces error (no silent dead run)", async () => {
    const fetchMock = (async (url: string, init?: RequestInit) => {
      const u = String(url);
      if (u.includes("/events")) {
        // Should never be reached: runId resolution fails first.
        return sseResponse([]);
      }
      if (init?.method === "POST" && u.includes("/v1/workflows")) {
        // Neither { runId } nor { run: { id } } — defensive contract drift case.
        return jsonResponse({ classification: { tier: "direct", reasons: [], safetyOverrides: [] } });
      }
      return jsonResponse({});
    }) as typeof fetch;

    const { result } = renderHook(() =>
      useConversationRun({
        apiClient: makeClient(fetchMock),
        conversationId: "conv-real-2",
        agentId: "agent-1",
        fetch: fetchMock,
      }),
    );

    act(() => {
      result.current.send("缺少 runId");
    });

    // No runId → throw → terminal error, NOT a frozen "connecting" no-response.
    await waitFor(() => expect(result.current.status).toBe("error"), { timeout: 5000 });
  });
});
