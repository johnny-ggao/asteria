/**
 * PagePairings runtime wiring tests.
 * Asserts that when an ApiClient is provided via RuntimeContext,
 * the page fetches real data from /v1/im/pairings (not just demo constants).
 */
import { render, waitFor } from "@testing-library/react";
import { PagePairings } from "../PagePairings";
import { RuntimeContext } from "../../runtime/runtimeContext";

function makeApiClient(paired: object[], pending: object[]) {
  return {
    get: async (p: string) => {
      if (p === "/v1/im/pairings") {return { paired, pending };}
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

test("PagePairings shows demo data when no apiClient", () => {
  const { container } = render(<PagePairings onNav={() => {}} />);
  expect(container.querySelector(".pair-wrap")).toBeTruthy();
  // demo has pair rows
  expect(container.querySelectorAll(".pair-row").length).toBeGreaterThan(0);
});

test("PagePairings fetches pairings from /v1/im/pairings when apiClient available", async () => {
  const livePaired = [
    {
      id: "p-live-1",
      peer: { kind: "user", id: "u1", displayName: "运行时真实用户" },
      channelId: "feishu",
      agentId: "agent-xyz",
      conversationId: "conv-1",
      profileId: "prof-1",
      createdAt: Date.now() - 86400_000 * 3,
    },
  ];

  const mockApiClient = makeApiClient(livePaired, []);

  const { container } = render(
    <RuntimeContext.Provider value={{
      apiClient: mockApiClient,
      profile: null,
      agents: [],
      bootstrapped: true,
      error: null,
    }}>
      <PagePairings onNav={() => {}} />
    </RuntimeContext.Provider>
  );

  await waitFor(() => {
    const names = Array.from(container.querySelectorAll(".set2-row-name"))
      .map((el) => el.textContent ?? "");
    expect(names.some((n) => n.includes("运行时真实用户"))).toBe(true);
  }, { timeout: 3000 });
});

test("PagePairings shows pending pairings from live data", async () => {
  const livePending = [
    {
      code: "123456",
      channelId: "feishu",
      peer: { kind: "user", id: "u2", displayName: "待审核用户" },
      createdAt: Date.now() - 300_000,
      expiresAt: Date.now() + 86400_000,
    },
  ];

  const mockApiClient = makeApiClient([], livePending);

  const { container } = render(
    <RuntimeContext.Provider value={{
      apiClient: mockApiClient,
      profile: null,
      agents: [],
      bootstrapped: true,
      error: null,
    }}>
      <PagePairings onNav={() => {}} />
    </RuntimeContext.Provider>
  );

  await waitFor(() => {
    const names = Array.from(container.querySelectorAll(".set2-row-name"))
      .map((el) => el.textContent ?? "");
    expect(names.some((n) => n.includes("待审核用户"))).toBe(true);
  }, { timeout: 3000 });
});

test("PagePairings falls back to demo data when apiClient fetch fails", async () => {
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
      <PagePairings onNav={() => {}} />
    </RuntimeContext.Provider>
  );

  // Should still render structure with demo data as fallback
  expect(container.querySelector(".pair-wrap")).toBeTruthy();
  expect(container.querySelectorAll(".pair-row").length).toBeGreaterThan(0);
});

test("PagePairings summary stats reflect live data counts", async () => {
  const livePaired = [
    {
      id: "p1",
      peer: { kind: "user", id: "u1", displayName: "用户甲" },
      channelId: "feishu",
      agentId: "agent-1",
      conversationId: "c1",
      profileId: "prof-1",
      createdAt: Date.now() - 86400_000,
    },
    {
      id: "p2",
      peer: { kind: "group", id: "g1", displayName: "群组乙" },
      channelId: "weixin",
      agentId: "agent-2",
      conversationId: "c2",
      profileId: "prof-1",
      createdAt: Date.now() - 86400_000 * 2,
    },
  ];
  const livePending = [
    {
      code: "654321",
      channelId: "feishu",
      peer: { kind: "user", id: "u3", displayName: "待授权" },
      createdAt: Date.now() - 60_000,
      expiresAt: Date.now() + 86400_000,
    },
  ];

  const mockApiClient = makeApiClient(livePaired, livePending);

  const { container } = render(
    <RuntimeContext.Provider value={{
      apiClient: mockApiClient,
      profile: null,
      agents: [],
      bootstrapped: true,
      error: null,
    }}>
      <PagePairings onNav={() => {}} />
    </RuntimeContext.Provider>
  );

  await waitFor(() => {
    const nums = Array.from(container.querySelectorAll(".conn-stat-num"))
      .map((el) => el.textContent ?? "");
    // pending count = 1, granted count = 2
    expect(nums).toContain("1");
    expect(nums).toContain("2");
  }, { timeout: 3000 });
});
