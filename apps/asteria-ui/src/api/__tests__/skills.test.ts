import { skillsApi } from "../skills";

test("list calls GET /v1/skills", async () => {
  const calls: string[] = [];
  const client = { get: async (p: string) => { calls.push(`GET ${p}`); return { items: [] }; } } as any;
  await skillsApi.list(client);
  expect(calls).toEqual(["GET /v1/skills"]);
});

test("list with agentId calls GET with query param", async () => {
  const calls: string[] = [];
  const client = { get: async (p: string) => { calls.push(`GET ${p}`); return { items: [] }; } } as any;
  await skillsApi.list(client, { agentId: "agent-1" });
  expect(calls[0]).toContain("/v1/skills");
  expect(calls[0]).toContain("agentId=agent-1");
});

test("detail calls GET /v1/skills/:source/:name", async () => {
  const calls: string[] = [];
  const client = { get: async (p: string) => { calls.push(`GET ${p}`); return {}; } } as any;
  await skillsApi.detail(client, "builtin", "read_pdf");
  expect(calls).toEqual(["GET /v1/skills/builtin/read_pdf"]);
});

test("detail encodes source and name", async () => {
  const calls: string[] = [];
  const client = { get: async (p: string) => { calls.push(`GET ${p}`); return {}; } } as any;
  await skillsApi.detail(client, "profile", "my skill");
  expect(calls[0]).toContain("/v1/skills/profile/my%20skill");
});

test("uploadCatalogZip calls POST /v1/skill-catalog/upload with form data", async () => {
  const calls: string[] = [];
  const client = { postForm: async (p: string) => { calls.push(`POST ${p}`); return {}; } } as any;
  const file = new File(["content"], "skill.zip", { type: "application/zip" });
  await skillsApi.uploadCatalogZip(client, file, "my-skill");
  expect(calls).toEqual(["POST /v1/skill-catalog/upload"]);
});

test("list with category query param", async () => {
  const calls: string[] = [];
  const client = { get: async (p: string) => { calls.push(`GET ${p}`); return { items: [] }; } } as any;
  await skillsApi.list(client, { category: "browser" });
  expect(calls[0]).toContain("category=browser");
});

test("installFromUrl posts install-from-url", async () => {
  const calls: unknown[] = [];
  const client = {
    post: async (p: string, body: unknown) => {
      calls.push(["POST", p, body]);
      return { jobId: "skjob-1" };
    },
  } as any;
  const res = await skillsApi.installFromUrl(client, { url: "https://example.com/s.zip" });
  expect(calls[0]).toEqual([
    "POST",
    "/v1/skill-catalog/install-from-url",
    { url: "https://example.com/s.zip" },
  ]);
  expect(res).toEqual({ jobId: "skjob-1" });
});

test("streamInstallJobEvents parses SSE data", async () => {
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(
        encoder.encode('data: {"jobId":"j1","phase":"download","status":"running","percent":50}\n\n'),
      );
      controller.close();
    },
  });
  const client = { base: "http://127.0.0.1:9999", token: "tok" } as any;
  globalThis.fetch = async () =>
    new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } });
  const events: unknown[] = [];
  const ac = new AbortController();
  for await (const evt of skillsApi.streamInstallJobEvents(client, "j1", ac.signal)) {
    events.push(evt);
  }
  expect(events).toHaveLength(1);
  expect((events[0] as { phase: string }).phase).toBe("download");
});

test("streamInstallJobEvents rejects invalid SSE event payloads", async () => {
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(
        encoder.encode('data: {"jobId":"j1","phase":"download","status":"running","percent":"50"}\n\n'),
      );
      controller.close();
    },
  });
  const client = { base: "http://127.0.0.1:9999", token: "tok" } as any;
  globalThis.fetch = async () =>
    new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } });
  const ac = new AbortController();

  await expect(async () => {
    for await (const _evt of skillsApi.streamInstallJobEvents(client, "j1", ac.signal)) {
      // consume generator
    }
  }).toThrow();
});
