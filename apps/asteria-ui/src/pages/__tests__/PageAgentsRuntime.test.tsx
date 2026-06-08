/**
 * PageAgents runtime wiring tests.
 * Asserts that when an ApiClient is provided via RuntimeContext,
 * the page fetches real agent data from /v1/agents (not just demo constants).
 */
import { render, waitFor } from "@testing-library/react";
import { PageAgents } from "../PageAgents";
import { RuntimeContext } from "../../runtime/runtimeContext";

function makeApiClient(agents: { id: string; name: string; description: string; model: string; tools: string[]; avatar?: string }[]) {
  return {
    get: async (p: string) => {
      if (p === "/v1/agents") {return { items: agents };}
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

const runtimeValue = (apiClient: any) => ({
  apiClient,
  profile: null,
  agents: [],
  bootstrapped: true,
  error: null,
});

test("PageAgents shows demo data when no apiClient", () => {
  const { container } = render(<PageAgents onNav={() => {}} />);
  expect(container.querySelector(".agents-grid")).toBeTruthy();
  expect(container.querySelector(".acard-new")).toBeTruthy();
});

test("PageAgents fetches agents from /v1/agents when apiClient available", async () => {
  const liveAgents = [
    {
      id: "live-agent-1",
      name: "运行时真实智能体",
      description: "从 API 加载的智能体",
      model: "claude-sonnet-4-5",
      tools: ["read_file", "write_file"],
      avatar: "teal",
      toolPreset: "default",
      toolInclude: [],
      toolExclude: [],
      workers: [],
      workspace: { id: "w1", name: "default", path: "/tmp" },
      instructions: "You are a helpful assistant.",
      reasoning: "medium",
      tone: "neutral",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  const mockApiClient = makeApiClient(liveAgents);

  const { container } = render(
    <RuntimeContext.Provider value={runtimeValue(mockApiClient)}>
      <PageAgents onNav={() => {}} />
    </RuntimeContext.Provider>
  );

  await waitFor(() => {
    const names = Array.from(container.querySelectorAll(".acard-name"))
      .map((el) => el.textContent ?? "");
    expect(names.some((n) => n.includes("运行时真实智能体"))).toBe(true);
  }, { timeout: 3000 });
});

test("PageAgents falls back to demo data when apiClient fetch fails", async () => {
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
    <RuntimeContext.Provider value={runtimeValue(failingClient)}>
      <PageAgents onNav={() => {}} />
    </RuntimeContext.Provider>
  );

  // Should still render grid with demo data
  expect(container.querySelector(".agents-grid")).toBeTruthy();
  expect(container.querySelector(".acard-new")).toBeTruthy();
});
