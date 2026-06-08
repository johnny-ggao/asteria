/**
 * useConversationContext.test.tsx
 *
 * Tests the read-only /context diagnostic fetch hook (D-10). Uses a stub
 * ApiClient (same pattern as the other conv hook tests) — no real HTTP.
 *
 * Covers: inert guard (null client / null id), success (Loaded), fresh/empty
 * (200 + empty values), 404 → empty (not error), real error → inline state,
 * and reloadKey-driven refetch. Asserts the hook NEVER touches console.
 */

import { renderHook, waitFor } from "@testing-library/react";
import { test, expect, describe, beforeEach, afterEach, mock } from "bun:test";
import { useConversationContext } from "../runtime/useConversationContext";
import type { ApiClient } from "../../runtime/apiClient";
import type { ConversationContextResponse } from "../../api/conversations";

// ─── Fixtures ───────────────────────────────────────────────────────────────

function makeLoadedContext(
  overrides: Partial<ConversationContextResponse> = {},
): ConversationContextResponse {
  return {
    conversationId: "conv-1",
    summary: "## 摘要\n\n用户请求整理上下文。",
    summarizedThroughMessageId: "m-9",
    rawItemCount: 12,
    updatedAt: "2026-05-31T00:00:00Z",
    budget: {
      windowTokens: 200000,
      ratio: 0.5,
      usedTokens: 4200,
      budgetTokens: 100000,
    },
    skillIndex: [{ name: "read_pdf", whenToUse: "当需要读取 PDF 时" }],
    retainedTurns: { count: 6 },
    ...overrides,
  };
}

function makeEmptyContext(): ConversationContextResponse {
  return {
    conversationId: "conv-1",
    summary: "",
    summarizedThroughMessageId: null,
    rawItemCount: 0,
    updatedAt: null,
    budget: { windowTokens: 200000, ratio: 0.5, usedTokens: 0, budgetTokens: 100000 },
    skillIndex: [],
    retainedTurns: { count: 0 },
  };
}

/** Build a stub ApiClient whose GET resolves/rejects on demand. */
function makeStubClient(
  getImpl: (path: string) => Promise<unknown>,
): ApiClient {
  return {
    base: "http://localhost:9000",
    token: "test",
    get: ((path: string) => getImpl(path)) as ApiClient["get"],
    post: (async () => ({})) as never,
    postForm: (async () => ({})) as never,
    put: (async () => ({})) as never,
    patch: (async () => ({})) as never,
    delete: async () => {},
  };
}

// ─── console-spy guard (T-21-05-01: no log of conversation/summary content) ──

let consoleLogSpy: ReturnType<typeof mock>;
let consoleErrorSpy: ReturnType<typeof mock>;
let origLog: typeof console.log;
let origError: typeof console.error;

beforeEach(() => {
  origLog = console.log;
  origError = console.error;
  consoleLogSpy = mock(() => {});
  consoleErrorSpy = mock(() => {});
  console.log = consoleLogSpy as never;
  console.error = consoleErrorSpy as never;
});

afterEach(() => {
  console.log = origLog;
  console.error = origError;
});

// ─── Tests ──────────────────────────────────────────────────────────────────

describe("useConversationContext", () => {
  test("is inert when apiClient is null", () => {
    const { result } = renderHook(() =>
      useConversationContext({ apiClient: null, conversationId: "conv-1" }),
    );
    expect(result.current.data).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  test("is inert when conversationId is null", () => {
    const client = makeStubClient(async () => makeLoadedContext());
    const { result } = renderHook(() =>
      useConversationContext({ apiClient: client, conversationId: null }),
    );
    expect(result.current.data).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  test("loads the materialized context (Loaded state)", async () => {
    const ctx = makeLoadedContext();
    const client = makeStubClient(async () => ctx);
    const { result } = renderHook(() =>
      useConversationContext({ apiClient: client, conversationId: "conv-1" }),
    );

    await waitFor(() => expect(result.current.loading).toBe(false), { timeout: 5000 });
    expect(result.current.data).toEqual(ctx);
    expect(result.current.error).toBeNull();
  });

  test("fresh conversation → 200 with empty values, lands in data (not error)", async () => {
    const empty = makeEmptyContext();
    const client = makeStubClient(async () => empty);
    const { result } = renderHook(() =>
      useConversationContext({ apiClient: client, conversationId: "conv-1" }),
    );

    await waitFor(() => expect(result.current.loading).toBe(false), { timeout: 5000 });
    expect(result.current.data).toEqual(empty);
    expect(result.current.error).toBeNull();
  });

  test("404 is treated as empty (data null, no error)", async () => {
    const client = makeStubClient(async () => {
      throw { status: 404, message: "not found" };
    });
    const { result } = renderHook(() =>
      useConversationContext({ apiClient: client, conversationId: "conv-1" }),
    );

    await waitFor(() => expect(result.current.loading).toBe(false), { timeout: 5000 });
    expect(result.current.data).toBeNull();
    expect(result.current.error).toBeNull();
  });

  test("real failure surfaces a 中文 inline error, never throws to console", async () => {
    const client = makeStubClient(async () => {
      throw { status: 500, message: "boom" };
    });
    const { result } = renderHook(() =>
      useConversationContext({ apiClient: client, conversationId: "conv-1" }),
    );

    await waitFor(() => expect(result.current.loading).toBe(false), { timeout: 5000 });
    expect(result.current.data).toBeNull();
    expect(result.current.error).toBe(
      "无法加载上下文诊断。请稍后重试，或检查会话是否仍然存在。",
    );
    expect(consoleLogSpy).not.toHaveBeenCalled();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  test("reloadKey change triggers a refetch", async () => {
    let calls = 0;
    const client = makeStubClient(async () => {
      calls += 1;
      return makeLoadedContext({ rawItemCount: calls });
    });

    const { result, rerender } = renderHook(
      ({ reloadKey }: { reloadKey: number }) =>
        useConversationContext({ apiClient: client, conversationId: "conv-1", reloadKey }),
      { initialProps: { reloadKey: 0 } },
    );

    await waitFor(() => expect(result.current.data?.rawItemCount).toBe(1), { timeout: 5000 });

    rerender({ reloadKey: 1 });

    await waitFor(() => expect(result.current.data?.rawItemCount).toBe(2), { timeout: 5000 });
    expect(calls).toBe(2);
  });
});
