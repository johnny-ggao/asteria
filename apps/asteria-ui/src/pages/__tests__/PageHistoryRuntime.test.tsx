/**
 * PageHistory runtime wiring tests.
 * Asserts that when an ApiClient is provided via RuntimeContext,
 * the page fetches real data from /v1/conversations (not just demo constants).
 */
import { render, waitFor } from "@testing-library/react";
import { PageHistory } from "../PageHistory";
import { RuntimeContext } from "../../runtime/runtimeContext";

/** Minimal ConversationListItemDto shape (all required fields per B-2.1 schema). */
function makeListItem(overrides: Record<string, unknown> = {}) {
  return {
    id: "conv-live-1",
    agentId: "agent-abc",
    title: "来自运行时的真实对话",
    permissionMode: "default" as const,
    workingDirectory: null,
    pinned: false,
    archived: false,
    updatedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    messageCount: 0,
    wordCount: 0,
    preview: "",
    ...overrides,
  };
}

function makeApiClient(conversations: ReturnType<typeof makeListItem>[]) {
  return {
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
  } as any;
}

test("PageHistory shows demo data when no apiClient", () => {
  const { container } = render(<PageHistory onNav={() => {}} />);
  expect(container.querySelector(".hist-shell")).toBeTruthy();
  // demo data has cards
  expect(container.querySelector(".hist-card")).toBeTruthy();
});

test("PageHistory fetches conversations from /v1/conversations when apiClient available", async () => {
  const runtimeConversations = [makeListItem()];

  const mockApiClient = makeApiClient(runtimeConversations);

  const { container } = render(
    <RuntimeContext.Provider value={{
      apiClient: mockApiClient,
      profile: null,
      agents: [{ id: "agent-abc", name: "测试智能体" }],
      bootstrapped: true,
      error: null,
    }}>
      <PageHistory onNav={() => {}} />
    </RuntimeContext.Provider>
  );

  await waitFor(() => {
    const titles = Array.from(container.querySelectorAll(".hist-card-title"))
      .map((el) => el.textContent ?? "");
    expect(titles.some((t) => t.includes("来自运行时的真实对话"))).toBe(true);
  }, { timeout: 3000 });
});

test("PageHistory shows error state when apiClient fetch fails (not demo cards)", async () => {
  const failingClient = {
    get: async () => { throw new Error("network error"); },
    post: async () => ({}),
    postForm: async () => ({}),
    put: async () => ({}),
    patch: async () => ({}),
    delete: async () => {},
    base: "http://127.0.0.1:9000",
    token: "test-token",
  } as any;

  const { container } = render(
    <RuntimeContext.Provider value={{
      apiClient: failingClient,
      profile: null,
      agents: [],
      bootstrapped: true,
      error: null,
    }}>
      <PageHistory onNav={() => {}} />
    </RuntimeContext.Provider>
  );

  await waitFor(() => {
    expect(container.textContent).toContain("无法加载对话列表");
  }, { timeout: 3000 });
  expect(container.querySelector(".hist-card")).toBeFalsy();
});
