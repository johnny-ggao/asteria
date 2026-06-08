/**
 * useConversationMessages.test.tsx
 *
 * TDD tests for the hook that loads real conversation message history.
 * Uses stub ApiClient (same pattern as conversations.test.ts) — no real HTTP.
 */

import { renderHook, waitFor } from "@testing-library/react";
import { test, expect, describe } from "bun:test";
import { useConversationMessages } from "../useConversationMessages";
import { createApiClient } from "../../../runtime/apiClient";
import type { ApiClient } from "../../../runtime/apiClient";
import type { MessageDto, ConversationDto } from "../../../api/conversations";

// ─── Fixture helpers ──────────────────────────────────────────────────────────

/** Minimal MessageDto fixture (user message). */
function makeUserMessage(id: string, text: string): MessageDto {
  return {
    id,
    conversationId: "conv-1",
    role: "user",
    content: text,
    runId: null,
    createdAt: "2026-05-19T00:00:00Z",
    attachments: [],
  };
}

/** Minimal MessageDto fixture (assistant message). */
function makeAssistantMessage(id: string, text: string): MessageDto {
  return {
    id,
    conversationId: "conv-1",
    role: "assistant",
    content: text,
    runId: "run-1",
    createdAt: "2026-05-19T00:00:01Z",
    attachments: [],
  };
}

/** MessageDto fixture (assistant message with completed usage total). */
function makeAssistantMessageWithTokenTotal(id: string, text: string): MessageDto {
  return {
    ...makeAssistantMessage(id, text),
    tokenTotal: 2412,
  };
}

/** MessageDto fixture (assistant message with parts + runDurationMs). */
function makeAssistantMessageWithParts(id: string, text: string): MessageDto {
  return {
    id,
    conversationId: "conv-1",
    role: "assistant",
    content: text,
    runId: "run-2",
    createdAt: "2026-05-19T00:00:02Z",
    attachments: [],
    parts: [
      { type: "reasoning", text: "thinking" },
      {
        type: "tool-call",
        callId: "c1",
        name: "read_file",
        input: { path: "/a.ts" },
        output: { ok: true },
        state: "output-available",
      },
      { type: "text", text },
    ],
    runDurationMs: 2400,
  };
}

/** Minimal ConversationDto fixture. */
function makeConversation(id: string, title: string): ConversationDto {
  return {
    id,
    agentId: "agent-1",
    title,
    permissionMode: "default",
    workingDirectory: null,
    createdAt: "2026-05-19T00:00:00Z",
    updatedAt: "2026-05-19T00:00:00Z",
    pinned: false,
    archived: false,
  };
}

/**
 * Build a stub ApiClient that returns canned results.
 * Paths examined: /messages path triggers messages(), otherwise get().
 */
function makeStubClient(opts: {
  messages?: () => Promise<MessageDto[]>;
  conv?: () => Promise<ConversationDto>;
  failWith?: Error;
}): ApiClient {
  return {
    base: "http://localhost:9000",
    token: "test",
    get: async (path: string) => {
      if (opts.failWith) {throw opts.failWith;}
      if (path.includes("/messages")) {
        // conversationsApi.listMessages calls client.get then extracts .items
        const items = await (opts.messages ?? (() => Promise.resolve([])))();
        return { items } as never;
      }
      return (await (opts.conv ?? (() => Promise.resolve(makeConversation("x", ""))))()) as never;
    },
    post: async () => ({}) as never,
    postForm: async () => ({}) as never,
    put: async () => ({}) as never,
    patch: async () => ({}) as never,
    delete: async () => {},
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("useConversationMessages", () => {
  test("stays idle (empty turns, loading=false) when apiClient is null", () => {
    const { result } = renderHook(() =>
      useConversationMessages({ apiClient: null, conversationId: "conv-1" }),
    );
    expect(result.current.turns).toEqual([]);
    expect(result.current.loading).toBe(false);
    expect(result.current.title).toBeNull();
  });

  test("stays idle when conversationId is null", () => {
    const client = makeStubClient({ messages: () => Promise.resolve([]) });
    const { result } = renderHook(() =>
      useConversationMessages({ apiClient: client, conversationId: null }),
    );
    expect(result.current.turns).toEqual([]);
    expect(result.current.loading).toBe(false);
  });

  test("loads and adapts user+assistant messages into turn view model", async () => {
    const msgs = [
      makeUserMessage("m1", "你好，帮我做点事"),
      makeAssistantMessage("m2", "好的，完成了"),
    ];
    const client = makeStubClient({
      messages: () => Promise.resolve(msgs),
      conv: () => Promise.resolve(makeConversation("conv-1", "测试会话标题")),
    });

    const { result } = renderHook(() =>
      useConversationMessages({ apiClient: client, conversationId: "conv-1" }),
    );

    await waitFor(() => expect(result.current.loading).toBe(false), { timeout: 5000 });

    expect(result.current.turns).toHaveLength(2);
    // first turn = user
    expect(result.current.turns[0].side).toBe("user");
    expect(result.current.turns[0].userText).toBe("你好，帮我做点事");
    // second turn = assist
    expect(result.current.turns[1].side).toBe("assist");
    expect(result.current.turns[1].replyText).toBe("好的，完成了");
  });

  test("preserves assistant tokenTotal from historical messages", async () => {
    const msgs = [
      makeUserMessage("m1", "你好"),
      makeAssistantMessageWithTokenTotal("m2", "完成"),
    ];
    const client = makeStubClient({
      messages: () => Promise.resolve(msgs),
      conv: () => Promise.resolve(makeConversation("conv-1", "token 测试会话")),
    });

    const { result } = renderHook(() =>
      useConversationMessages({ apiClient: client, conversationId: "conv-1" }),
    );

    await waitFor(() => expect(result.current.loading).toBe(false), { timeout: 5000 });

    expect(result.current.turns[1].side).toBe("assist");
    expect(result.current.turns[1].tokenTotal).toBe(2412);
  });

  test("title comes from real conversation get", async () => {
    const client = makeStubClient({
      messages: () => Promise.resolve([]),
      conv: () => Promise.resolve(makeConversation("conv-1", "真实会话标题")),
    });

    const { result } = renderHook(() =>
      useConversationMessages({ apiClient: client, conversationId: "conv-1" }),
    );

    await waitFor(() => expect(result.current.loading).toBe(false), { timeout: 5000 });
    expect(result.current.title).toBe("真实会话标题");
  });

  test("returns empty turns (not demo data) when conversation has no messages", async () => {
    const client = makeStubClient({
      messages: () => Promise.resolve([]),
      conv: () => Promise.resolve(makeConversation("conv-1", "空会话")),
    });

    const { result } = renderHook(() =>
      useConversationMessages({ apiClient: client, conversationId: "conv-1" }),
    );

    await waitFor(() => expect(result.current.loading).toBe(false), { timeout: 5000 });
    expect(result.current.turns).toEqual([]);
  });

  test("calls listMessages endpoint (path includes /messages)", async () => {
    const calledPaths: string[] = [];
    const client: ApiClient = {
      base: "http://localhost:9000",
      token: "test",
      get: async (path: string) => {
        calledPaths.push(path);
        // conversationsApi.listMessages extracts .items; .get returns ConversationDto directly
        if (path.includes("/messages")) {return { items: [] } as never;}
        return makeConversation("conv-99", "x") as never;
      },
      post: async () => ({}) as never,
      postForm: async () => ({}) as never,
      put: async () => ({}) as never,
      patch: async () => ({}) as never,
      delete: async () => {},
    };

    const { result } = renderHook(() =>
      useConversationMessages({ apiClient: client, conversationId: "conv-99" }),
    );

    await waitFor(() => expect(result.current.loading).toBe(false), { timeout: 5000 });
    expect(calledPaths.some((p) => p.includes("/v1/conversations/conv-99/messages"))).toBe(true);
  });

  test("sets error and loading=false on fetch failure", async () => {
    const client = makeStubClient({ failWith: new Error("network error") });

    const { result } = renderHook(() =>
      useConversationMessages({ apiClient: client, conversationId: "conv-1" }),
    );

    await waitFor(() => expect(result.current.loading).toBe(false), { timeout: 5000 });
    expect(result.current.error).toBeTruthy();
    expect(result.current.turns).toEqual([]);
  });

  test("reconstructs plan+duration from MessageDto.parts and runDurationMs", async () => {
    const msgs = [
      makeUserMessage("m1", "帮我读文件"),
      makeAssistantMessageWithParts("m2", "好的，已读取文件内容"),
    ];
    const client = makeStubClient({
      messages: () => Promise.resolve(msgs),
      conv: () => Promise.resolve(makeConversation("conv-1", "parts 测试会话")),
    });

    const { result } = renderHook(() =>
      useConversationMessages({ apiClient: client, conversationId: "conv-1" }),
    );

    await waitFor(() => expect(result.current.loading).toBe(false), { timeout: 5000 });

    expect(result.current.turns).toHaveLength(2);
    const assist = result.current.turns[1];
    expect(assist.side).toBe("assist");
    // plan 已定义
    expect(assist.plan).toBeDefined();
    // plan 步骤 kinds: reasoning → "think", tool-call read_file → "tool"
    expect(assist.plan!.map((s) => s.kind)).toEqual(["think", "tool"]);
    // duration 从 runDurationMs=2400ms → "2.4s"
    expect(assist.duration).toBe("2.4s");
  });

  test("M-C: refetches listMessages when reloadKey changes (run completion)", async () => {
    let calls = 0;
    const convBody = { id: "c1", agentId: "a", title: "T", permissionMode: "default", workingDirectory: null, createdAt: "2026-05-19T00:00:00Z", updatedAt: "2026-05-19T00:00:00Z", pinned: false, archived: false };
    const fetchMock = ((url: string) => {
      const u = String(url);
      if (u.includes("/messages")) {
        calls += 1;
        // First load: empty. After reloadKey bump: one user + one assistant (server-persisted).
        const items = calls === 1
          ? []
          : [
              { id: "sm1", conversationId: "c1", role: "user", content: "你好", runId: null, createdAt: "2026-05-19T00:00:00Z", attachments: [] },
              { id: "sm2", conversationId: "c1", role: "assistant", content: "服务端回复", runId: "r1", createdAt: "2026-05-19T00:00:01Z", attachments: [] },
            ];
        return new Response(JSON.stringify({ items }), { status: 200, headers: { "content-type": "application/json" } });
      }
      return new Response(JSON.stringify(convBody), { status: 200, headers: { "content-type": "application/json" } });
    }) as typeof fetch;

    const client = createApiClient(
      { gateway: { port: 9000 }, token: "test-token-1234567890123456789012345678901234567890" },
      { fetch: fetchMock },
    );

    const { result, rerender } = renderHook(
      ({ reloadKey }) =>
        useConversationMessages({ apiClient: client, conversationId: "c1", reloadKey }),
      { initialProps: { reloadKey: 0 } },
    );

    await waitFor(() => expect(result.current.turns.length).toBe(0), { timeout: 5000 });
    expect(calls).toBe(1);

    rerender({ reloadKey: 1 }); // simulates a run completing
    await waitFor(() => expect(result.current.turns.length).toBe(2), { timeout: 5000 });
    expect(calls).toBe(2);
    expect(result.current.turns[0].userText).toBe("你好");
    expect(result.current.turns[1].replyText).toBe("服务端回复");
  });
});
