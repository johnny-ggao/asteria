/**
 * ContextPanel.test.tsx
 *
 * Tests the D-10 /context 诊断面板 across its four mutually-exclusive states
 * (Loading / Empty / Loaded / Error) plus the 刷新上下文 refresh action.
 * Uses a stub ApiClient (happy-dom + testing-library) — no real HTTP, no pixels.
 *
 * Note: happy-dom renders DOM structure, NOT pixels. These tests assert
 * structure/copy/wiring; visual fidelity (token colors, meter geometry) is
 * confirmed at the human-verify checkpoint against a live run.
 */

import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { test, expect, describe } from "bun:test";
import { ContextPanel } from "../ContextPanel";
import type { ApiClient } from "../../runtime/apiClient";
import type { ConversationContextResponse } from "../../api/conversations";

function makeLoadedContext(
  overrides: Partial<ConversationContextResponse> = {},
): ConversationContextResponse {
  return {
    conversationId: "conv-1",
    summary: "用户请求整理上下文的历史摘要。",
    summarizedThroughMessageId: "m-9",
    rawItemCount: 12,
    updatedAt: "2026-05-31T00:00:00Z",
    budget: { windowTokens: 200000, ratio: 0.5, usedTokens: 4200, budgetTokens: 100000 },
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

function makeStubClient(getImpl: (path: string) => Promise<unknown>): ApiClient {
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

describe("ContextPanel", () => {
  test("Loading: renders skeleton blocks while the fetch is in flight", () => {
    // Never-resolving fetch keeps the hook in loading state.
    const client = makeStubClient(() => new Promise(() => {}));
    const { container } = render(
      <ContextPanel apiClient={client} conversationId="conv-1" />,
    );
    expect(container.querySelector('[data-state="loading"]')).not.toBeNull();
    expect(container.querySelectorAll(".context-skeleton-row").length).toBeGreaterThan(0);
  });

  test("Empty: 200 + empty values renders the empty-state heading + body", async () => {
    const client = makeStubClient(async () => makeEmptyContext());
    const { container } = render(
      <ContextPanel apiClient={client} conversationId="conv-1" />,
    );
    await waitFor(() =>
      expect(container.querySelector('[data-state="empty"]')).not.toBeNull(),
    );
    expect(screen.getByText("暂无上下文数据")).toBeDefined();
    expect(
      screen.getByText(
        "该会话尚未触发上下文组装。发送一条消息后，摘要、预算与技能索引将在此显示。",
      ),
    ).toBeDefined();
  });

  test("Loaded: renders all four sections with data", async () => {
    const client = makeStubClient(async () => makeLoadedContext());
    render(<ContextPanel apiClient={client} conversationId="conv-1" />);

    await waitFor(() => expect(screen.getByText("历史摘要")).toBeDefined());
    expect(screen.getByText("预算明细")).toBeDefined();
    expect(screen.getByText("技能索引")).toBeDefined();
    expect(screen.getByText("保留轮次")).toBeDefined();
    // skill row content
    expect(screen.getByText("read_pdf")).toBeDefined();
    expect(screen.getByText("当需要读取 PDF 时")).toBeDefined();
    // retained-turns count
    expect(screen.getByText("6")).toBeDefined();
    // budget numerics (mono, comma-formatted)
    expect(screen.getByText("4,200")).toBeDefined();
    expect(screen.getByText("200,000")).toBeDefined();
  });

  test("Loaded: empty summary shows the no-summary sub-state copy", async () => {
    const client = makeStubClient(async () =>
      makeLoadedContext({ summary: "" }),
    );
    render(<ContextPanel apiClient={client} conversationId="conv-1" />);
    await waitFor(() =>
      expect(screen.getByText("历史尚未超出预算，无需摘要。")).toBeDefined(),
    );
  });

  test("Loaded: empty skill index shows the no-skills sub-state copy", async () => {
    const client = makeStubClient(async () =>
      makeLoadedContext({ skillIndex: [] }),
    );
    render(<ContextPanel apiClient={client} conversationId="conv-1" />);
    await waitFor(() =>
      expect(screen.getByText("当前会话无已安装技能。")).toBeDefined(),
    );
  });

  test("Loaded: budget meter gains the over-budget class only when usedTokens > budgetTokens", async () => {
    const overClient = makeStubClient(async () =>
      makeLoadedContext({
        budget: { windowTokens: 200000, ratio: 0.5, usedTokens: 120000, budgetTokens: 100000 },
      }),
    );
    const { container } = render(
      <ContextPanel apiClient={overClient} conversationId="conv-1" />,
    );
    await waitFor(() =>
      expect(container.querySelector(".context-budget-track.over")).not.toBeNull(),
    );
  });

  test("Error: non-empty error renders inline error copy + refresh action (no toast)", async () => {
    const client = makeStubClient(async () => {
      throw { status: 500, message: "boom" };
    });
    const { container } = render(
      <ContextPanel apiClient={client} conversationId="conv-1" />,
    );
    await waitFor(() =>
      expect(container.querySelector('[data-state="error"]')).not.toBeNull(),
    );
    expect(
      screen.getByText(
        "无法加载上下文诊断。请稍后重试，或检查会话是否仍然存在。",
      ),
    ).toBeDefined();
    expect(container.querySelector(".context-error-action")).not.toBeNull();
  });

  test("Refresh action re-fetches without a full reload", async () => {
    let calls = 0;
    const client = makeStubClient(async () => {
      calls += 1;
      return makeLoadedContext({ retainedTurns: { count: calls } });
    });
    render(<ContextPanel apiClient={client} conversationId="conv-1" />);

    await waitFor(() => expect(screen.getByText("1")).toBeDefined());

    const refreshBtn = screen.getByLabelText("刷新上下文");
    fireEvent.click(refreshBtn);

    await waitFor(() => expect(screen.getByText("2")).toBeDefined());
    expect(calls).toBe(2);
  });

  test("is inert (no fetch) when conversationId is null → renders empty state", () => {
    const client = makeStubClient(async () => makeLoadedContext());
    const { container } = render(
      <ContextPanel apiClient={client} conversationId={null} />,
    );
    expect(container.querySelector('[data-state="empty"]')).not.toBeNull();
  });
});
