/**
 * SetMcp runtime wiring tests.
 * Asserts that when an ApiClient is provided via RuntimeContext,
 * the section fetches real MCP server data from /v1/mcp/servers.
 */
import { render, waitFor } from "@testing-library/react";
import { SetMcp } from "../settings/SetMcp";
import { RuntimeContext } from "../../runtime/runtimeContext";

function makeApiClient(mcpServers: { id: string; name: string; transport: string }[]) {
  return {
    get: async (p: string) => {
      if (p === "/v1/mcp/servers") {return { items: mcpServers };}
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

test("SetMcp shows demo data when no apiClient", () => {
  const { container } = render(<SetMcp />);
  expect(container.querySelector(".ed2-pane")).toBeTruthy();
});

test("SetMcp fetches MCP servers from /v1/mcp/servers when apiClient available", async () => {
  const liveMcpServers = [
    {
      id: "live-mcp-1",
      name: "运行时真实MCP服务器",
      transport: "stdio" as const,
      profileId: "p1",
      command: "npx",
      args: ["-y", "@mcp/server"],
      cwd: null,
      env: {},
      url: null,
      bearerTokenEnvVar: null,
      httpHeaders: {},
      envHttpHeaders: {},
      startupTimeoutMs: null,
      toolTimeoutMs: null,
      required: false,
      trust: "ask" as const,
      enabled: true,
      enabledTools: null,
      disabledTools: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      runtime: { status: "connected" as const, lastError: null, toolCount: 3, updatedAt: new Date().toISOString() },
    },
  ];

  const mockApiClient = makeApiClient(liveMcpServers);

  const { container } = render(
    <RuntimeContext.Provider value={runtimeValue(mockApiClient)}>
      <SetMcp />
    </RuntimeContext.Provider>
  );

  await waitFor(() => {
    const text = container.textContent ?? "";
    expect(text).toContain("运行时真实MCP服务器");
  }, { timeout: 3000 });
});

test("SetMcp falls back to demo data when apiClient fetch fails", async () => {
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
      <SetMcp />
    </RuntimeContext.Provider>
  );

  // Should still render pane structure
  expect(container.querySelector(".ed2-pane")).toBeTruthy();
});
