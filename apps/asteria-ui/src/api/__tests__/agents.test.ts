import { agentsApi } from "../agents";

test("list calls GET /v1/agents", async () => {
  const calls: string[] = [];
  const client = {
    get: async (p: string) => {
      calls.push(`GET ${p}`);
      return { items: [] };
    },
  } as any;
  await agentsApi.list(client);
  expect(calls).toEqual(["GET /v1/agents"]);
});

test("get calls GET /v1/agents/:id", async () => {
  const calls: string[] = [];
  const client = {
    get: async (p: string) => {
      calls.push(`GET ${p}`);
      return { id: "a1", name: "Test" };
    },
  } as any;
  await agentsApi.get(client, "a1");
  expect(calls).toEqual(["GET /v1/agents/a1"]);
});

test("list returns items array from response", async () => {
  const items = [{ id: "a1", name: "Test Agent" }];
  const client = {
    get: async () => ({ items }),
  } as any;
  const result = await agentsApi.list(client);
  expect(result).toEqual(items);
});

test("listFiles calls GET /v1/agents/:id/files", async () => {
  const calls: string[] = [];
  const client = {
    get: async (p: string) => {
      calls.push(`GET ${p}`);
      return { agentId: "a1", rootPath: "/r", corePath: "/r/.vulture", files: [] };
    },
  } as any;
  await agentsApi.listFiles(client, "a1");
  expect(calls).toEqual(["GET /v1/agents/a1/files"]);
});

test("getFile calls GET /v1/agents/:id/files/:name with encoded name", async () => {
  const calls: string[] = [];
  const client = {
    get: async (p: string) => {
      calls.push(`GET ${p}`);
      return {
        agentId: "a1", rootPath: "/r", corePath: "/r/.vulture",
        file: { name: "AGENTS.md", path: "/r/.vulture/AGENTS.md", missing: false, content: "# x" },
      };
    },
  } as any;
  await agentsApi.getFile(client, "a1", "AGENTS.md");
  expect(calls).toEqual(["GET /v1/agents/a1/files/AGENTS.md"]);
});
