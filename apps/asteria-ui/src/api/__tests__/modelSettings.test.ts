import { modelSettingsApi } from "../modelSettings";

test("get calls GET /v1/model-settings", async () => {
  const calls: string[] = [];
  const client = {
    get: async (p: string) => {
      calls.push(`GET ${p}`);
      return { providers: [] };
    },
  } as any;
  await modelSettingsApi.get(client);
  expect(calls).toEqual(["GET /v1/model-settings"]);
});

test("test calls POST /v1/model-settings/test", async () => {
  const calls: string[] = [];
  const client = {
    post: async (p: string, body: unknown) => {
      calls.push(`POST ${p}`);
      return { ok: true, provider: "anthropic", model: "claude", profileId: "p1", message: "ok" };
    },
  } as any;
  await modelSettingsApi.test(client, { modelRef: "anthropic/claude-sonnet-4-5" });
  expect(calls).toEqual(["POST /v1/model-settings/test"]);
});

test("get returns ModelSettingsResponse with providers", async () => {
  const providers = [{ id: "anthropic", name: "Anthropic", models: [], authProfiles: [], authOrder: [] }];
  const client = {
    get: async () => ({ providers }),
  } as any;
  const result = await modelSettingsApi.get(client);
  expect((result as any).providers).toEqual(providers);
});

test("createConnection POSTs an openai-compatible connection body", async () => {
  let captured: { path: string; body: any } | null = null;
  const client = {
    post: async (path: string, body: unknown) => {
      captured = { path, body };
      return { id: "custom:x" };
    },
  } as any;
  await modelSettingsApi.createConnection(client, {
    name: "Qwen",
    baseUrl: "https://x/v1",
    models: ["a", "b"],
  });
  expect(captured!.path).toBe("/v1/model-settings/connections");
  expect(captured!.body).toEqual({
    name: "Qwen",
    kind: "openai-compatible",
    baseUrl: "https://x/v1",
    models: ["a", "b"],
  });
});

test("updateConnection PATCHes the connection with the partial body", async () => {
  let captured: { path: string; body: any } | null = null;
  const client = {
    patch: async (path: string, body: unknown) => {
      captured = { path, body };
      return { id: "custom:x" };
    },
  } as any;
  await modelSettingsApi.updateConnection(client, "custom:x", {
    baseUrl: "https://y/v1",
    models: ["m1", "m2"],
  });
  expect(captured!.path).toBe("/v1/model-settings/connections/custom:x");
  expect(captured!.body).toEqual({ baseUrl: "https://y/v1", models: ["m1", "m2"] });
});

test("deleteConnection DELETEs the connection by id", async () => {
  const calls: string[] = [];
  const client = {
    delete: async (p: string) => {
      calls.push(p);
    },
  } as any;
  await modelSettingsApi.deleteConnection(client, "custom:x");
  expect(calls).toEqual(["/v1/model-settings/connections/custom:x"]);
});
