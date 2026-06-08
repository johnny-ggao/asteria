import { conversationsApi } from "../conversations";

test("list calls GET /v1/conversations", async () => {
  const calls: string[] = [];
  const client = { get: async (p: string) => { calls.push(`GET ${p}`); return { items: [] }; } } as any;
  await conversationsApi.list(client);
  expect(calls).toEqual(["GET /v1/conversations"]);
});

test("list with agentId calls GET with query param", async () => {
  const calls: string[] = [];
  const client = { get: async (p: string) => { calls.push(`GET ${p}`); return { items: [] }; } } as any;
  await conversationsApi.list(client, { agentId: "a1" });
  expect(calls[0]).toContain("/v1/conversations");
  expect(calls[0]).toContain("agentId=a1");
});

test("create calls POST /v1/conversations", async () => {
  const calls: string[] = [];
  const client = { post: async (p: string) => { calls.push(`POST ${p}`); return {}; } } as any;
  await conversationsApi.create(client, { title: "t" } as any);
  expect(calls).toEqual(["POST /v1/conversations"]);
});

test("get calls GET /v1/conversations/:id", async () => {
  const calls: string[] = [];
  const client = { get: async (p: string) => { calls.push(`GET ${p}`); return {}; } } as any;
  await conversationsApi.get(client, "c1");
  expect(calls).toEqual(["GET /v1/conversations/c1"]);
});

test("update calls PATCH /v1/conversations/:id", async () => {
  const calls: string[] = [];
  const client = { patch: async (p: string) => { calls.push(`PATCH ${p}`); return {}; } } as any;
  await conversationsApi.update(client, "c1", { title: "new" } as any);
  expect(calls).toEqual(["PATCH /v1/conversations/c1"]);
});

test("delete calls DELETE /v1/conversations/:id", async () => {
  const calls: string[] = [];
  const client = { delete: async (p: string) => { calls.push(`DELETE ${p}`); } } as any;
  await conversationsApi.delete(client, "c1");
  expect(calls).toEqual(["DELETE /v1/conversations/c1"]);
});

test("getActiveSkill calls GET active-skill", async () => {
  const calls: string[] = [];
  const client = { get: async (p: string) => { calls.push(`GET ${p}`); return { skillName: null }; } } as any;
  await conversationsApi.getActiveSkill(client, "c1");
  expect(calls).toEqual(["GET /v1/conversations/c1/active-skill"]);
});

test("setActiveSkill posts skillName", async () => {
  const calls: unknown[] = [];
  const client = {
    post: async (p: string, body: unknown) => {
      calls.push(["POST", p, body]);
      return { skillName: "alpha" };
    },
  } as any;
  await conversationsApi.setActiveSkill(client, "c1", { skillName: "alpha" });
  expect(calls[0]).toEqual([
    "POST",
    "/v1/conversations/c1/active-skill",
    { skillName: "alpha" },
  ]);
});
