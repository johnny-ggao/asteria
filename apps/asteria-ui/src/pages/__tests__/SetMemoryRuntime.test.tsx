import { fireEvent, render, waitFor } from "@testing-library/react";
import { SetMemory } from "../settings/SetMemory";
import { RuntimeContext } from "../../runtime/runtimeContext";

function makeApiClient() {
  const calls: string[] = [];
  const memories = [
    {
      id: "mem-1",
      dedupKey: "user:u1:pref.theme",
      scope: "user",
      key: "pref.theme",
      value: "dark",
      userId: "u1",
      source: "manual",
      supportingRuns: 0,
      version: 1,
      createdAt: "2026-05-25T00:00:00.000Z",
      updatedAt: "2026-05-25T00:00:00.000Z",
    },
  ];
  const queue = [
    {
      id: "rvw-1",
      scope: "user",
      key: "pref.locale",
      proposedValue: "zh-CN",
      userId: "u1",
      source: "agent_reflection",
      supportingRuns: 1,
      status: "pending" as const,
      createdAt: "2026-05-25T00:00:00.000Z",
    },
  ];
  const client = {
    calls,
    get: async (path: string) => {
      calls.push(`GET ${path}`);
      if (path === "/v1/memory") {return { items: memories };}
      if (path === "/v1/memory/review-queue?status=pending") {return { items: queue };}
      if (path === "/v1/memory/settings") {
        return {
          writeEnabled: true,
          updatedAt: "2026-05-25T00:00:00.000Z",
        };
      }
      if (path === "/v1/memory/export") {
        return {
          items: memories,
          metadata: {
            exportedAt: "2026-05-25T00:00:00.000Z",
            count: memories.length,
          },
        };
      }
      return { items: [] };
    },
    patch: async (path: string, body: unknown) => {
      calls.push(`PATCH ${path} ${JSON.stringify(body)}`);
      return {
        writeEnabled: Boolean((body as { writeEnabled?: boolean }).writeEnabled),
        updatedAt: "2026-05-25T00:01:00.000Z",
      };
    },
    post: async (path: string, body: unknown) => {
      calls.push(`POST ${path} ${JSON.stringify(body)}`);
      return {
        item: {
          ...queue[0],
          status: path.endsWith("/approve") ? "approved" : "rejected",
          reviewedAt: "2026-05-25T00:01:00.000Z",
          reviewedBy: "operator",
        },
        memory: path.endsWith("/approve")
          ? {
            id: "mem-2",
            dedupKey: "user:u1:pref.locale",
            scope: "user",
            key: "pref.locale",
            value: "zh-CN",
            userId: "u1",
            source: "manual",
            supportingRuns: 0,
            version: 1,
            createdAt: "2026-05-25T00:01:00.000Z",
            updatedAt: "2026-05-25T00:01:00.000Z",
          }
          : null,
      };
    },
    delete: async (path: string) => {
      calls.push(`DELETE ${path}`);
      return { deleted: true };
    },
    put: async () => ({}),
    postForm: async () => ({}),
    base: "http://127.0.0.1:9000",
    token: "test-token",
  } as any;
  return client;
}

const runtimeValue = (apiClient: any) => ({
  apiClient,
  profile: null,
  agents: [],
  bootstrapped: true,
  error: null,
});

test("SetMemory shows runtime loading failure message when no apiClient", async () => {
  const { container } = render(<SetMemory />);
  await waitFor(() => {
    expect(container.textContent ?? "").toContain("等待运行时连接后加载记忆管理");
  });
});

test("SetMemory fetches live memory data and renders grouped rows", async () => {
  const apiClient = makeApiClient();
  const { container } = render(
    <RuntimeContext.Provider value={runtimeValue(apiClient)}>
      <SetMemory />
    </RuntimeContext.Provider>
  );

  await waitFor(() => {
    const text = container.textContent ?? "";
    expect(text).toContain("pref.theme: dark");
    expect(text).toContain("pref.locale: zh-CN");
    expect(apiClient.calls).toContain("GET /v1/memory");
    expect(apiClient.calls).toContain("GET /v1/memory/settings");
  });
});

test("SetMemory can toggle writeEnabled, approve queue items, and delete memory", async () => {
  const apiClient = makeApiClient();
  const { container, getAllByText, getByText } = render(
    <RuntimeContext.Provider value={runtimeValue(apiClient)}>
      <SetMemory />
    </RuntimeContext.Provider>
  );

  await waitFor(() => {
    expect(container.textContent ?? "").toContain("pref.theme: dark");
  });

  const toggle = container.querySelector('[role="switch"]');
  expect(toggle).toBeTruthy();
  fireEvent.click(toggle!);

  await waitFor(() => {
    expect(apiClient.calls.some((call: string) => call.startsWith("PATCH /v1/memory/settings"))).toBe(true);
  });

  fireEvent.click(getByText("批准"));
  await waitFor(() => {
    expect(apiClient.calls.some((call: string) => call.startsWith("POST /v1/memory/review-queue/rvw-1/approve"))).toBe(true);
  });

  fireEvent.click(getAllByText("删除")[1]);
  await waitFor(() => {
    expect(apiClient.calls).toContain("DELETE /v1/memory/mem-1");
  });
});
