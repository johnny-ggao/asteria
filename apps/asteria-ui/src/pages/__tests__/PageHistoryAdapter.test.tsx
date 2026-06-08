/**
 * B-2.3: PageHistory adapter tests.
 * Verifies that live-shaped ConversationListItemDto values are correctly
 * mapped through dtoToEntry and that scope filters partition correctly.
 */
import { render, waitFor } from "@testing-library/react";
import { PageHistory } from "../PageHistory";
import { RuntimeContext } from "../../runtime/runtimeContext";
import type { RuntimeContextValue } from "../../runtime/runtimeContext";

function makeConversationListItem(overrides: Record<string, unknown> = {}) {
  return {
    id: "conv-1",
    agentId: "agent-1",
    title: "Test Conversation",
    permissionMode: "default" as const,
    workingDirectory: null,
    pinned: false,
    archived: false,
    createdAt: "2026-05-19T10:00:00Z",
    updatedAt: "2026-05-19T11:00:00Z",
    // ConversationListItemDto aggregates
    messageCount: 7,
    wordCount: 1234,
    preview: "这是最后一条消息的预览文本",
    ...overrides,
  };
}

function makeRuntimeValue(conversations: ReturnType<typeof makeConversationListItem>[]): RuntimeContextValue {
  return {
    apiClient: {
      get: async (p: string) => {
        if (p === "/v1/conversations") {return { items: conversations };}
        return {};
      },
      post: async () => ({}),
      postForm: async () => ({}),
      put: async () => ({}),
      patch: async () => ({}),
      delete: async () => {},
      base: "http://127.0.0.1:9000",
      token: "test-token",
    } as any,
    profile: null,
    agents: [{ id: "agent-1", name: "研发协作员" }],
    bootstrapped: true,
    error: null,
  };
}

test("dtoToEntry maps real messageCount to turns field", async () => {
  const item = makeConversationListItem({ messageCount: 12 });
  const { container } = render(
    <RuntimeContext.Provider value={makeRuntimeValue([item])}>
      <PageHistory onNav={() => {}} />
    </RuntimeContext.Provider>,
  );

  await waitFor(() => {
    const foot = container.querySelector(".hist-card-foot");
    expect(foot).toBeTruthy();
    // Should show "12 轮" not "0 轮"
    expect(foot!.textContent).toContain("12");
    expect(foot!.textContent).toContain("轮");
  }, { timeout: 3000 });
});

test("dtoToEntry maps real wordCount to words field", async () => {
  const item = makeConversationListItem({ wordCount: 2500 });
  const { container } = render(
    <RuntimeContext.Provider value={makeRuntimeValue([item])}>
      <PageHistory onNav={() => {}} />
    </RuntimeContext.Provider>,
  );

  await waitFor(() => {
    const foot = container.querySelector(".hist-card-foot");
    expect(foot).toBeTruthy();
    // Should show "2,500 字" (real wordCount) not "0 字" (hardcoded)
    expect(foot!.textContent).toContain("2,500");
    expect(foot!.textContent).toContain("字");
  }, { timeout: 3000 });
});

test("dtoToEntry maps real preview field", async () => {
  const previewText = "这是真实的预览内容，来自网关聚合";
  const item = makeConversationListItem({ preview: previewText });
  const { container } = render(
    <RuntimeContext.Provider value={makeRuntimeValue([item])}>
      <PageHistory onNav={() => {}} />
    </RuntimeContext.Provider>,
  );

  await waitFor(() => {
    const preview = container.querySelector(".hist-card-preview");
    expect(preview).toBeTruthy();
    expect(preview!.textContent).toContain(previewText);
  }, { timeout: 3000 });
});

test("dtoToEntry maps pinned:true — card shows chip-brand chip", async () => {
  const item = makeConversationListItem({ pinned: true });
  const { container } = render(
    <RuntimeContext.Provider value={makeRuntimeValue([item])}>
      <PageHistory onNav={() => {}} />
    </RuntimeContext.Provider>,
  );

  await waitFor(() => {
    const card = container.querySelector(".hist-card");
    expect(card).toBeTruthy();
    expect(card!.querySelector(".chip-brand")).toBeTruthy();
  }, { timeout: 3000 });
});

test("dtoToEntry maps archived:true — card shows 归档 chip", async () => {
  const item = makeConversationListItem({ archived: true });
  const { container } = render(
    <RuntimeContext.Provider value={makeRuntimeValue([item])}>
      <PageHistory onNav={() => {}} />
    </RuntimeContext.Provider>,
  );

  await waitFor(() => {
    const card = container.querySelector(".hist-card");
    expect(card).toBeTruthy();
    expect(card!.querySelector(".chip")?.textContent).toContain("归档");
  }, { timeout: 3000 });
});

test("scope filter pinned shows only pinned live items", async () => {
  const items = [
    makeConversationListItem({ id: "c1", title: "Pinned Conv", pinned: true, archived: false }),
    makeConversationListItem({ id: "c2", title: "Normal Conv", pinned: false, archived: false }),
    makeConversationListItem({ id: "c3", title: "Archived Conv", pinned: false, archived: true }),
  ];
  const { container } = render(
    <RuntimeContext.Provider value={makeRuntimeValue(items)}>
      <PageHistory onNav={() => {}} />
    </RuntimeContext.Provider>,
  );

  await waitFor(() => {
    expect(container.querySelectorAll(".hist-card").length).toBe(3);
  }, { timeout: 3000 });

  // Click "置顶" scope button
  const railItems = container.querySelectorAll(".hist-rail-item");
  const pinnedBtn = Array.from(railItems).find((el) =>
    el.textContent?.includes("置顶"),
  ) as HTMLElement | undefined;
  expect(pinnedBtn).toBeTruthy();
  pinnedBtn!.click();

  await waitFor(() => {
    const cards = container.querySelectorAll(".hist-card");
    expect(cards.length).toBe(1);
    expect(cards[0].querySelector(".hist-card-title")!.textContent).toContain("Pinned Conv");
  }, { timeout: 3000 });
});

test("scope filter archived shows only archived live items", async () => {
  const items = [
    makeConversationListItem({ id: "c1", title: "Normal Conv", pinned: false, archived: false }),
    makeConversationListItem({ id: "c2", title: "Archived Conv 1", pinned: false, archived: true }),
    makeConversationListItem({ id: "c3", title: "Archived Conv 2", pinned: false, archived: true }),
  ];
  const { container } = render(
    <RuntimeContext.Provider value={makeRuntimeValue(items)}>
      <PageHistory onNav={() => {}} />
    </RuntimeContext.Provider>,
  );

  await waitFor(() => {
    expect(container.querySelectorAll(".hist-card").length).toBe(3);
  }, { timeout: 3000 });

  // Click "归档" scope button
  const railItems = container.querySelectorAll(".hist-rail-item");
  const archivedBtn = Array.from(railItems).find((el) =>
    el.textContent?.includes("归档"),
  ) as HTMLElement | undefined;
  expect(archivedBtn).toBeTruthy();
  archivedBtn!.click();

  await waitFor(() => {
    const cards = container.querySelectorAll(".hist-card");
    expect(cards.length).toBe(2);
    const titles = Array.from(cards).map((c) => c.querySelector(".hist-card-title")?.textContent ?? "");
    expect(titles.every((t) => t.includes("Archived"))).toBe(true);
  }, { timeout: 3000 });
});
