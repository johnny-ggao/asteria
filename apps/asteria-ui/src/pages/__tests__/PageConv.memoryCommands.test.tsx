import { fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "bun:test";
import type { ReactNode } from "react";
import { createApiClient } from "../../runtime/apiClient";
import { RuntimeContext } from "../../runtime/runtimeContext";
import { PageConv } from "../PageConv";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function makeClient(fetchMock: typeof fetch) {
  return createApiClient(
    { gateway: { port: 9000 }, token: "test-token-1234567890123456789012345678901234567890" },
    { fetch: fetchMock },
  );
}

function makeWrapper(fetchMock: typeof fetch) {
  const apiClient = makeClient(fetchMock);
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <RuntimeContext.Provider
        value={{
          apiClient,
          profile: { id: "u1", name: "Test User", activeAgentId: "agent-x" },
          agents: [{ id: "agent-x", name: "测试助手", model: "gpt-4o" }],
          bootstrapped: true,
          error: null,
        }}
      >
        {children}
      </RuntimeContext.Provider>
    );
  };
}

const _nativeConfirm = window.confirm;

beforeEach(() => {
  window.confirm = () => true;
});

afterEach(() => {
  window.confirm = _nativeConfirm;
});

test("PageConv remember: command calls /v1/memory instead of starting a workflow", async () => {
  const calls: string[] = [];
  const fetchMock = (async (url: string, init?: RequestInit) => {
    const u = String(url);
    const method = init?.method ?? "GET";
    calls.push(`${method} ${u}`);

    if (u.includes("/messages")) {
      return jsonResponse({ items: [] });
    }
    if (u.includes("/v1/conversations/conv-memory/active-skill")) {
      return jsonResponse({ skillName: null });
    }
    if (u.includes("/v1/conversations/conv-memory")) {
      return jsonResponse({
        id: "conv-memory",
        agentId: "agent-x",
        title: "记忆命令",
        permissionMode: "default",
        workingDirectory: null,
        createdAt: "2026-05-26T00:00:00Z",
        updatedAt: "2026-05-26T00:00:00Z",
        pinned: false,
        archived: false,
      });
    }
    if (u.includes("/v1/model-settings")) {
      return jsonResponse({
        connections: [{ id: "openai", authProfiles: [{ status: "configured" }] }],
        defaultModel: { connectionId: "openai", model: "gpt-4o" },
      });
    }
    if (u.includes("/v1/skills")) {
      return jsonResponse({ items: [] });
    }
    if (u.includes("/v1/memory") && method === "POST") {
      return jsonResponse({
        id: "mem-1",
        dedupKey: "user:u1:pref.theme",
        scope: "user",
        key: "pref.theme",
        value: "dark",
        userId: "u1",
        source: "manual",
        supportingRuns: 0,
        version: 1,
        createdAt: "2026-05-26T00:00:00Z",
        updatedAt: "2026-05-26T00:00:00Z",
      });
    }
    if (u.includes("/v1/workflows")) {
      return jsonResponse({ runId: "should-not-run" });
    }
    return jsonResponse({});
  }) as typeof fetch;

  const { container } = render(
    <PageConv onNav={() => {}} initialConversationId="conv-memory" initialAgentId="agent-x" />,
    { wrapper: makeWrapper(fetchMock) },
  );

  await waitFor(() => {
    expect(container.querySelector("textarea")).toBeTruthy();
  });

  const textarea = container.querySelector("textarea") as HTMLTextAreaElement;
  fireEvent.change(textarea, { target: { value: "remember: pref.theme = dark" } });
  fireEvent.keyDown(textarea, { key: "Enter", code: "Enter", shiftKey: false });

  await waitFor(() => {
    expect(calls.some((call) => call.includes("POST http://127.0.0.1:9000/v1/memory"))).toBe(true);
    expect(calls.some((call) => call.includes("/v1/workflows"))).toBe(false);
    expect(container.textContent).toContain("已记住 pref.theme");
  });
});
