import { workflowsApi, workflowEventsUrl } from "../workflows";

test("create calls POST /v1/workflows", async () => {
  const calls: string[] = [];
  const client = { post: async (p: string) => { calls.push(`POST ${p}`); return { id: "r1" }; } } as any;
  const r = await workflowsApi.create(client, {} as any);
  expect(calls).toEqual(["POST /v1/workflows"]);
  expect(r.id).toBe("r1");
});

test("get calls GET /v1/workflows/:id", async () => {
  const calls: string[] = [];
  const client = { get: async (p: string) => { calls.push(`GET ${p}`); return {}; } } as any;
  await workflowsApi.get(client, "r1");
  expect(calls).toEqual(["GET /v1/workflows/r1"]);
});

test("listForConversation calls GET /v1/conversations/:id/workflows", async () => {
  const calls: string[] = [];
  const client = { get: async (p: string) => { calls.push(`GET ${p}`); return { items: [] }; } } as any;
  await workflowsApi.listForConversation(client, "c1");
  expect(calls).toEqual(["GET /v1/conversations/c1/workflows"]);
});

test("events url targets the SSE endpoint", () => {
  expect(workflowEventsUrl("http://127.0.0.1:9000", "r1")).toBe(
    "http://127.0.0.1:9000/v1/workflows/r1/events",
  );
});

test("events url encodes run id", () => {
  expect(workflowEventsUrl("http://127.0.0.1:9000", "r/1")).toBe(
    "http://127.0.0.1:9000/v1/workflows/r%2F1/events",
  );
});
