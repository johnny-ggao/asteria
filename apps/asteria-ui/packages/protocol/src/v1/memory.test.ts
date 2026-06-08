import { describe, expect, test } from "bun:test";
import {
  CreateMemoryEntryRequestSchema,
  CreateMemoryRequestSchema,
  MemoryDeleteResponseSchema,
  MemoryEntrySchema,
  MemoryEntryScopeSchema,
  MemoryEntrySourceSchema,
  MemoryExportResponseSchema,
  MemoryListResponseSchema,
  MemoryManagementListResponseSchema,
  MemoryReviewDecisionRequestSchema,
  MemoryReviewDecisionResponseSchema,
  MemorySchema,
  MemorySettingsSchema,
  MemoryStatusResponseSchema,
  MemorySuggestionListResponseSchema,
  MemorySuggestionSchema,
  MemoryReviewQueueEntrySchema,
  MemoryReviewQueueListResponseSchema,
  UpdateMemorySettingsRequestSchema,
} from "./memory";

describe("Memory protocol schemas", () => {
  test("parses memories and status responses", () => {
    const memory = MemorySchema.parse({
      id: "memchunk-1",
      agentId: "agent-1",
      content: "Project codename is Vulture.",
      path: "MEMORY.md",
      heading: null,
      startLine: 1,
      endLine: 3,
      source: "file",
      createdAt: "2026-05-06T00:00:00.000Z",
      updatedAt: "2026-05-06T00:01:00.000Z",
    });

    expect(MemoryListResponseSchema.parse({ items: [memory] }).items[0]?.source).toBe("file");
    expect(MemoryStatusResponseSchema.parse({
      agentId: "agent-1",
      rootPath: "/tmp/workspace",
      fileCount: 1,
      chunkCount: 1,
      indexedAt: "2026-05-06T00:01:00.000Z",
      files: [{
        path: "MEMORY.md",
        status: "indexed",
        indexedAt: "2026-05-06T00:01:00.000Z",
        errorMessage: null,
      }],
    }).chunkCount).toBe(1);
  });

  test("parses create requests and suggestions", () => {
    expect(CreateMemoryRequestSchema.parse({ content: "  durable fact  " }).content).toBe("durable fact");

    const suggestion = MemorySuggestionSchema.parse({
      id: "memsuggest-1",
      agentId: "agent-1",
      runId: "wf-1",
      conversationId: "conv-1",
      content: "Project codename is Vulture.",
      reason: "User confirmed it.",
      targetPath: "MEMORY.md",
      status: "pending",
      createdAt: "2026-05-06T00:00:00.000Z",
      updatedAt: "2026-05-06T00:01:00.000Z",
    });

    expect(MemorySuggestionListResponseSchema.parse({ items: [suggestion] }).items[0]?.status).toBe("pending");
  });

  test("rejects empty content, invalid source/status, and extra fields", () => {
    expect(() => CreateMemoryRequestSchema.parse({ content: "   " })).toThrow();
    expect(() => MemorySchema.parse({
      id: "mem-1",
      agentId: "agent-1",
      content: "fact",
      source: "remote",
      createdAt: "2026-05-06T00:00:00.000Z",
      updatedAt: "2026-05-06T00:01:00.000Z",
    })).toThrow();
    expect(() => MemorySuggestionSchema.parse({
      id: "memsuggest-1",
      agentId: "agent-1",
      runId: null,
      conversationId: null,
      content: "fact",
      reason: "reason",
      targetPath: "MEMORY.md",
      status: "done",
      createdAt: "2026-05-06T00:00:00.000Z",
      updatedAt: "2026-05-06T00:01:00.000Z",
    })).toThrow();
    expect(() => MemoryListResponseSchema.parse({ items: [], total: 0 })).toThrow();
  });

  test("parses MemoryEntry and rejects extra fields", () => {
    const entry = MemoryEntrySchema.parse({
      id: "mem-1",
      dedupKey: "user:u1:pref",
      scope: "user",
      key: "pref",
      value: "dark mode",
      userId: "u1",
      source: "manual",
      supportingRuns: 0,
      version: 1,
      createdAt: "2026-05-25T00:00:00.000Z",
      updatedAt: "2026-05-25T00:00:00.000Z",
    });
    expect(entry.scope).toBe("user");
    expect(() => MemoryEntrySchema.parse({ ...entry, extraField: 1 })).toThrow();
  });

  test("parses memory management responses and settings payloads", () => {
    const entry = MemoryEntrySchema.parse({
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
    });
    expect(MemoryManagementListResponseSchema.parse({ items: [entry] }).items).toHaveLength(1);
    expect(MemorySettingsSchema.parse({
      writeEnabled: true,
      updatedAt: "2026-05-25T00:00:00.000Z",
    }).writeEnabled).toBe(true);
    expect(UpdateMemorySettingsRequestSchema.parse({ writeEnabled: false }).writeEnabled).toBe(false);
    expect(CreateMemoryEntryRequestSchema.parse({
      scope: "project",
      key: "release.window",
      value: "2026-Q2",
      source: "manual",
    }).scope).toBe("project");
  });

  test("parses review queue decisions and export envelopes", () => {
    const review = MemoryReviewQueueEntrySchema.parse({
      id: "rvw-1",
      scope: "user",
      key: "pref.theme",
      proposedValue: "dark",
      userId: "u1",
      source: "agent_reflection",
      supportingRuns: 2,
      status: "pending",
      createdAt: "2026-05-25T00:00:00.000Z",
    });
    expect(MemoryReviewQueueListResponseSchema.parse({ items: [review] }).items[0]?.status).toBe("pending");
    expect(MemoryReviewDecisionRequestSchema.parse({ reviewedBy: "operator" }).reviewedBy).toBe("operator");
    expect(MemoryReviewDecisionResponseSchema.parse({
      item: { ...review, status: "approved", reviewedAt: "2026-05-25T00:01:00.000Z", reviewedBy: "operator" },
      memory: {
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
        updatedAt: "2026-05-25T00:01:00.000Z",
      },
    }).item.status).toBe("approved");
    expect(MemoryExportResponseSchema.parse({
      items: [],
      metadata: {
        exportedAt: "2026-05-25T00:00:00.000Z",
        count: 0,
      },
    }).metadata.count).toBe(0);
  });

  test("parses delete propagation contract", () => {
    const response = MemoryDeleteResponseSchema.parse({
      deleted: true,
      item: {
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
      propagation: {
        memories: true,
        reviewQueue: true,
        conversationCache: true,
        mcpForget: "skipped",
        tombstoneEvent: true,
        walCheckpoint: true,
        uiCacheKey: "memory:mem-1:123",
      },
    });
    expect(response.propagation.mcpForget).toBe("skipped");
  });

  test("MemoryEntryScopeSchema accepts conversation", () => {
    expect(MemoryEntryScopeSchema.parse("conversation")).toBe("conversation");
  });

  test("MemoryEntrySourceSchema accepts mcp_recall", () => {
    const entry = MemoryEntrySchema.parse({
      id: "mem-mcp-1",
      dedupKey: "user:u1:mcp.hit-1",
      scope: "user",
      key: "mcp.hit-1",
      value: "semantic recall text",
      userId: "u1",
      source: "mcp_recall",
      supportingRuns: 0,
      version: 1,
      createdAt: "2026-05-25T00:00:00.000Z",
      updatedAt: "2026-05-25T00:00:00.000Z",
    });
    expect(entry.source).toBe("mcp_recall");
    expect(() => MemoryEntrySourceSchema.parse("unknown_source")).toThrow();
  });
});
