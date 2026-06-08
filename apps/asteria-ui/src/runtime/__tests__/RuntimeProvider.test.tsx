import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, mock, test } from "bun:test";
import { useContext, createContext } from "react";
import { RuntimeProvider, useApiClient, useBootstrap } from "../RuntimeProvider";

// Mock Tauri invoke so useRuntimeDescriptor returns data synchronously
mock.module("@tauri-apps/api/core", () => ({
  invoke: async (cmd: string) => {
    if (cmd === "get_runtime_info") {
      return {
        apiVersion: "v1",
        gateway: { port: 9999 },
        shell: { port: 9998 },
        token: "tok",
        pid: 1,
        startedAt: "2026-05-18T00:00:00Z",
        shellVersion: "1.0.0",
      };
    }
    return null;
  },
}));

// Mock fetch so useGatewayBootstrap succeeds quickly
const mockFetch = async (url: string): Promise<Response> => {
  const u = String(url);
  if (u.includes("/v1/profile")) {
    return new Response(
      JSON.stringify({ id: "p1", name: "Test User", activeAgentId: "a1" }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  }
  if (u.includes("/v1/agents")) {
    // REAL contract: GET /v1/agents returns an AgentListResponse envelope
    // ({ items: Agent[] }), NOT a bare array (matches apps/frontend/src/api/agents.ts).
    // A bare-array fixture here previously masked a white-screen bug where
    // useGatewayBootstrap stored the raw envelope object as `agents`.
    return new Response(JSON.stringify({ items: [{ id: "a1", name: "Agent 1" }] }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }
  return new Response("not found", { status: 404 });
};

// Patch global fetch for bootstrap calls
const origFetch = globalThis.fetch;

describe("RuntimeProvider", () => {
  test("renders children when gateway is reachable", async () => {
    globalThis.fetch = mockFetch as typeof fetch;
    try {
      render(
        <RuntimeProvider>
          <div data-testid="child">hello</div>
        </RuntimeProvider>,
      );
      expect(screen.getByTestId("child")).toBeTruthy();
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  test("renders children even when Tauri descriptor fails", async () => {
    // Override mock so invoke rejects — simulates no-Tauri/no-gateway env.
    // NOTE: this test intentionally does NOT assert on the context `error`
    // field. useDescriptorSource wraps invoke in invokeTauriRuntimeWithRetry
    // (30 attempts, exponential backoff capped at 10s), so the error only
    // surfaces after the full retry budget — far longer than any sane test
    // timeout. The behaviour this test guards is the user-visible one:
    // children must still render while the descriptor is unresolved, so the
    // app does not white-screen. A future test can cover the error-surfacing
    // path by exercising the immediate-failure DEV browser branch in
    // resolveBrowserDevDescriptor.
    mock.module("@tauri-apps/api/core", () => ({
      invoke: async () => { throw new Error("Tauri not available"); },
    }));

    function ErrorConsumer() {
      useBootstrap();
      return <div data-testid="child">hello</div>;
    }

    render(
      <RuntimeProvider>
        <ErrorConsumer />
      </RuntimeProvider>,
    );

    // Children MUST still render — RuntimeProvider must not replace them with ErrorState
    expect(screen.getByTestId("child")).toBeTruthy();

    // Restore working mock
    mock.module("@tauri-apps/api/core", () => ({
      invoke: async (cmd: string) => {
        if (cmd === "get_runtime_info") {
          return {
            apiVersion: "v1",
            gateway: { port: 9999 },
            shell: { port: 9998 },
            token: "tok",
            pid: 1,
            startedAt: "2026-05-18T00:00:00Z",
            shellVersion: "1.0.0",
          };
        }
        return null;
      },
    }));
  });

  test("useApiClient returns null before descriptor loads", () => {
    let capturedClient: ReturnType<typeof useApiClient> = null;
    function Consumer() {
      capturedClient = useApiClient();
      return null;
    }
    // Override so invoke never resolves (pending)
    mock.module("@tauri-apps/api/core", () => ({
      invoke: () => new Promise(() => {}),
    }));
    render(
      <RuntimeProvider>
        <Consumer />
      </RuntimeProvider>,
    );
    expect(capturedClient).toBeNull();

    // Restore
    mock.module("@tauri-apps/api/core", () => ({
      invoke: async (cmd: string) => {
        if (cmd === "get_runtime_info") {
          return {
            apiVersion: "v1",
            gateway: { port: 9999 },
            shell: { port: 9998 },
            token: "tok",
            pid: 1,
            startedAt: "2026-05-18T00:00:00Z",
            shellVersion: "1.0.0",
          };
        }
        return null;
      },
    }));
  });

  test("useBootstrap exposes bootstrapped = false before gateway responds", () => {
    let capturedBootstrap: ReturnType<typeof useBootstrap> | null = null;
    function Consumer() {
      capturedBootstrap = useBootstrap();
      return null;
    }
    mock.module("@tauri-apps/api/core", () => ({
      invoke: () => new Promise(() => {}),
    }));
    render(
      <RuntimeProvider>
        <Consumer />
      </RuntimeProvider>,
    );
    expect(capturedBootstrap!.bootstrapped).toBe(false);

    mock.module("@tauri-apps/api/core", () => ({
      invoke: async (cmd: string) => {
        if (cmd === "get_runtime_info") {
          return {
            apiVersion: "v1",
            gateway: { port: 9999 },
            shell: { port: 9998 },
            token: "tok",
            pid: 1,
            startedAt: "2026-05-18T00:00:00Z",
            shellVersion: "1.0.0",
          };
        }
        return null;
      },
    }));
  });

  // Regression: GET /v1/agents returns an envelope ({ items: Agent[] }); a prior
  // bug stored the raw object as `agents`, so consumers' agents.find(...) threw
  // "agents.find is not a function" and white-screened the whole app (no error
  // boundary above PageConv). `agents` MUST always be an array.
  test("useBootstrap exposes agents as an array after gateway bootstrap (envelope unwrapped)", async () => {
    mock.module("@tauri-apps/api/core", () => ({
      invoke: async (cmd: string) => {
        if (cmd === "get_runtime_info") {
          return {
            apiVersion: "v1",
            gateway: { port: 9999 },
            shell: { port: 9998 },
            token: "tok",
            pid: 1,
            startedAt: "2026-05-18T00:00:00Z",
            shellVersion: "1.0.0",
          };
        }
        return null;
      },
    }));
    let captured: ReturnType<typeof useBootstrap> | null = null;
    function Consumer() {
      captured = useBootstrap();
      return <div data-testid="child">hi</div>;
    }
    globalThis.fetch = mockFetch as typeof fetch;
    try {
      render(
        <RuntimeProvider>
          <Consumer />
        </RuntimeProvider>,
      );
      await waitFor(() => {
        expect(captured!.bootstrapped).toBe(true);
      }, { timeout: 3000 });
      expect(Array.isArray(captured!.agents)).toBe(true);
      expect(typeof captured!.agents.find).toBe("function");
      expect(captured!.agents.find((a) => a.id === "a1")?.name).toBe("Agent 1");
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
