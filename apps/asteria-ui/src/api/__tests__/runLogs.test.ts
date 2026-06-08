import { runLogsApi } from "../runLogs";

test("list calls GET /v1/run-logs", async () => {
  const calls: string[] = [];
  const client = { get: async (p: string) => { calls.push(`GET ${p}`); return { items: [], nextOffset: null }; } } as any;
  await runLogsApi.list(client);
  expect(calls).toEqual(["GET /v1/run-logs"]);
});

test("list with status filter includes query param", async () => {
  const calls: string[] = [];
  const client = { get: async (p: string) => { calls.push(`GET ${p}`); return { items: [], nextOffset: null }; } } as any;
  await runLogsApi.list(client, { status: "succeeded" });
  expect(calls[0]).toContain("/v1/run-logs");
  expect(calls[0]).toContain("status=succeeded");
});

test("list with agentId filter includes query param", async () => {
  const calls: string[] = [];
  const client = { get: async (p: string) => { calls.push(`GET ${p}`); return { items: [], nextOffset: null }; } } as any;
  await runLogsApi.list(client, { agentId: "agent-1" });
  expect(calls[0]).toContain("agentId=agent-1");
});

test("list with limit and offset adds correct params", async () => {
  const calls: string[] = [];
  const client = { get: async (p: string) => { calls.push(`GET ${p}`); return { items: [], nextOffset: null }; } } as any;
  await runLogsApi.list(client, { limit: 20, offset: 40 });
  expect(calls[0]).toContain("limit=20");
  expect(calls[0]).toContain("offset=40");
});

test("trace calls GET /v1/workflows/:id/trace", async () => {
  const calls: string[] = [];
  const client = { get: async (p: string) => { calls.push(`GET ${p}`); return { events: [] }; } } as any;
  await runLogsApi.trace(client, "run-abc");
  expect(calls).toEqual(["GET /v1/workflows/run-abc/trace"]);
});

test("trace encodes run id", async () => {
  const calls: string[] = [];
  const client = { get: async (p: string) => { calls.push(`GET ${p}`); return { events: [] }; } } as any;
  await runLogsApi.trace(client, "run/abc");
  expect(calls[0]).toContain("/v1/workflows/run%2Fabc/trace");
});
