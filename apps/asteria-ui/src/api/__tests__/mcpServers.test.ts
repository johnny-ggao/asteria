import { mcpServersApi } from "../mcpServers";

test("list calls GET /v1/mcp/servers", async () => {
  const calls: string[] = [];
  const client = {
    get: async (p: string) => {
      calls.push(`GET ${p}`);
      return { items: [] };
    },
  } as any;
  await mcpServersApi.list(client);
  expect(calls).toEqual(["GET /v1/mcp/servers"]);
});

test("reconnect calls POST /v1/mcp/servers/:id/reconnect", async () => {
  const calls: string[] = [];
  const client = {
    post: async (p: string) => {
      calls.push(`POST ${p}`);
      return {};
    },
  } as any;
  await mcpServersApi.reconnect(client, "fs");
  expect(calls).toEqual(["POST /v1/mcp/servers/fs/reconnect"]);
});

test("list returns items array from response", async () => {
  const items = [{ id: "fs", name: "filesystem", transport: "stdio" }];
  const client = {
    get: async () => ({ items }),
  } as any;
  const result = await mcpServersApi.list(client);
  expect(result).toEqual(items);
});
