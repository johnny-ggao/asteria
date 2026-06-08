import { memoryApi } from "../memory";

test("list calls GET /v1/memory", async () => {
  const calls: string[] = [];
  const client = {
    get: async (path: string) => {
      calls.push(`GET ${path}`);
      return { items: [] };
    },
  } as any;
  await memoryApi.list(client);
  expect(calls).toEqual(["GET /v1/memory"]);
});

test("list with scope and owner filters encodes query params", async () => {
  const calls: string[] = [];
  const client = {
    get: async (path: string) => {
      calls.push(path);
      return { items: [] };
    },
  } as any;
  await memoryApi.list(client, { scope: "user", userId: "u1" });
  expect(calls[0]).toContain("/v1/memory?");
  expect(calls[0]).toContain("scope=user");
  expect(calls[0]).toContain("userId=u1");
});

test("create, delete, and export hit the expected endpoints", async () => {
  const calls: unknown[] = [];
  const client = {
    post: async (path: string, body: unknown) => {
      calls.push(["POST", path, body]);
      return {};
    },
    delete: async (path: string) => {
      calls.push(["DELETE", path]);
      return { deleted: true };
    },
    get: async (path: string) => {
      calls.push(["GET", path]);
      return { items: [], metadata: { exportedAt: "2026-05-25T00:00:00.000Z", count: 0 } };
    },
  } as any;

  await memoryApi.create(client, {
    scope: "project",
    key: "release.window",
    value: "2026-Q2",
    source: "manual",
  });
  await memoryApi.delete(client, "mem-1");
  await memoryApi.exportAll(client);

  expect(calls[0]).toEqual([
    "POST",
    "/v1/memory",
    {
      scope: "project",
      key: "release.window",
      value: "2026-Q2",
      source: "manual",
    },
  ]);
  expect(calls[1]).toEqual(["DELETE", "/v1/memory/mem-1"]);
  expect(calls[2]).toEqual(["GET", "/v1/memory/export"]);
});

test("review queue and settings endpoints are wired", async () => {
  const calls: unknown[] = [];
  const client = {
    get: async (path: string) => {
      calls.push(["GET", path]);
      if (path.startsWith("/v1/memory/review-queue")) {return { items: [] };}
      return { writeEnabled: true, updatedAt: "2026-05-25T00:00:00.000Z" };
    },
    post: async (path: string, body: unknown) => {
      calls.push(["POST", path, body]);
      return { item: { id: "rvw-1", status: "approved" }, memory: null };
    },
    patch: async (path: string, body: unknown) => {
      calls.push(["PATCH", path, body]);
      return { writeEnabled: false, updatedAt: "2026-05-25T00:01:00.000Z" };
    },
  } as any;

  await memoryApi.listReviewQueue(client, "pending");
  await memoryApi.approveReview(client, "rvw-1", { reviewedBy: "operator" });
  await memoryApi.getSettings(client);
  await memoryApi.updateSettings(client, { writeEnabled: false });

  expect(calls[0]).toEqual(["GET", "/v1/memory/review-queue?status=pending"]);
  expect(calls[1]).toEqual([
    "POST",
    "/v1/memory/review-queue/rvw-1/approve",
    { reviewedBy: "operator" },
  ]);
  expect(calls[2]).toEqual(["GET", "/v1/memory/settings"]);
  expect(calls[3]).toEqual(["PATCH", "/v1/memory/settings", { writeEnabled: false }]);
});
