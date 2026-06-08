import { z } from "zod";
import { Iso8601Schema } from "./index";

const NonEmptyStringSchema = z.string().trim().min(1);

export const MemorySourceSchema = z.enum(["legacy", "file"]);
export type MemorySource = z.infer<typeof MemorySourceSchema>;

export const MemorySchema = z
  .object({
    id: NonEmptyStringSchema,
    agentId: NonEmptyStringSchema,
    content: z.string(),
    path: z.string().optional(),
    heading: z.string().nullable().optional(),
    startLine: z.number().int().positive().optional(),
    endLine: z.number().int().positive().optional(),
    source: MemorySourceSchema.optional(),
    createdAt: Iso8601Schema,
    updatedAt: Iso8601Schema,
  })
  .strict();
export type Memory = z.infer<typeof MemorySchema>;

export const MemoryListResponseSchema = z
  .object({
    items: z.array(MemorySchema),
  })
  .strict();
export type MemoryListResponse = z.infer<typeof MemoryListResponseSchema>;

export const CreateMemoryRequestSchema = z
  .object({
    content: z.string().transform((value) => value.trim()).pipe(NonEmptyStringSchema),
  })
  .strict();
export type CreateMemoryRequest = z.infer<typeof CreateMemoryRequestSchema>;

export const MemoryFileStatusSchema = z
  .object({
    path: NonEmptyStringSchema,
    status: z.enum(["indexed", "failed"]),
    indexedAt: Iso8601Schema,
    errorMessage: z.string().nullable(),
  })
  .strict();
export type MemoryFileStatus = z.infer<typeof MemoryFileStatusSchema>;

export const MemoryStatusResponseSchema = z
  .object({
    agentId: NonEmptyStringSchema,
    rootPath: NonEmptyStringSchema,
    fileCount: z.number().int().nonnegative(),
    chunkCount: z.number().int().nonnegative(),
    indexedAt: Iso8601Schema.nullable(),
    files: z.array(MemoryFileStatusSchema),
  })
  .strict();
export type MemoryStatusResponse = z.infer<typeof MemoryStatusResponseSchema>;

export const MemorySuggestionStatusSchema = z.enum(["pending", "accepted", "dismissed"]);
export type MemorySuggestionStatus = z.infer<typeof MemorySuggestionStatusSchema>;

export const MemorySuggestionSchema = z
  .object({
    id: NonEmptyStringSchema,
    agentId: NonEmptyStringSchema,
    runId: NonEmptyStringSchema.nullable(),
    conversationId: NonEmptyStringSchema.nullable(),
    content: z.string(),
    reason: z.string(),
    targetPath: NonEmptyStringSchema,
    status: MemorySuggestionStatusSchema,
    createdAt: Iso8601Schema,
    updatedAt: Iso8601Schema,
  })
  .strict();
export type MemorySuggestion = z.infer<typeof MemorySuggestionSchema>;

export const MemorySuggestionListResponseSchema = z
  .object({
    items: z.array(MemorySuggestionSchema),
  })
  .strict();
export type MemorySuggestionListResponse = z.infer<typeof MemorySuggestionListResponseSchema>;

export const MemoryEntryScopeSchema = z.enum([
  "user",
  "workspace",
  "agent",
  "project",
  "conversation",
]);
export type MemoryEntryScope = z.infer<typeof MemoryEntryScopeSchema>;

export const MemoryEntrySourceSchema = z.enum([
  "user_message",
  "agent_reflection",
  "tool_observation",
  "manual",
  "mcp_recall",
]);
export type MemoryEntrySource = z.infer<typeof MemoryEntrySourceSchema>;

export const MemoryEntrySchema = z
  .object({
    id: NonEmptyStringSchema,
    dedupKey: NonEmptyStringSchema,
    scope: MemoryEntryScopeSchema,
    key: NonEmptyStringSchema,
    value: z.string(),
    userId: z.string().nullable().optional(),
    agentId: NonEmptyStringSchema.nullable().optional(),
    conversationId: NonEmptyStringSchema.nullable().optional(),
    workspaceId: NonEmptyStringSchema.nullable().optional(),
    source: MemoryEntrySourceSchema,
    confidence: z.number().min(0).max(1).nullable().optional(),
    supportingRuns: z.number().int().nonnegative().default(0),
    ttlTurns: z.number().int().positive().nullable().optional(),
    ttlExpiresAt: Iso8601Schema.nullable().optional(),
    tombstonedAt: Iso8601Schema.nullable().optional(),
    version: z.number().int().positive().default(1),
    createdAt: Iso8601Schema,
    updatedAt: Iso8601Schema,
  })
  .strict();
export type MemoryEntry = z.infer<typeof MemoryEntrySchema>;

export const MemoryReviewQueueEntrySchema = z
  .object({
    id: NonEmptyStringSchema,
    scope: MemoryEntryScopeSchema,
    key: NonEmptyStringSchema,
    proposedValue: z.string(),
    userId: z.string().nullable().optional(),
    agentId: NonEmptyStringSchema.nullable().optional(),
    conversationId: NonEmptyStringSchema.nullable().optional(),
    workspaceId: NonEmptyStringSchema.nullable().optional(),
    source: MemoryEntrySourceSchema,
    confidence: z.number().min(0).max(1).nullable().optional(),
    supportingRuns: z.number().int().nonnegative().default(0),
    status: z.enum(["pending", "approved", "rejected"]),
    createdAt: Iso8601Schema,
    reviewedAt: Iso8601Schema.nullable().optional(),
    reviewedBy: z.string().nullable().optional(),
  })
  .strict();
export type MemoryReviewQueueEntry = z.infer<typeof MemoryReviewQueueEntrySchema>;
export type MemoryReviewStatus = MemoryReviewQueueEntry["status"];

export const MemoryManagementListResponseSchema = z
  .object({
    items: z.array(MemoryEntrySchema),
  })
  .strict();
export type MemoryManagementListResponse = z.infer<typeof MemoryManagementListResponseSchema>;

export const MemoryReviewQueueListResponseSchema = z
  .object({
    items: z.array(MemoryReviewQueueEntrySchema),
  })
  .strict();
export type MemoryReviewQueueListResponse = z.infer<typeof MemoryReviewQueueListResponseSchema>;

export const MemorySettingsSchema = z
  .object({
    writeEnabled: z.boolean(),
    updatedAt: Iso8601Schema,
  })
  .strict();
export type MemorySettings = z.infer<typeof MemorySettingsSchema>;

export const UpdateMemorySettingsRequestSchema = z
  .object({
    writeEnabled: z.boolean(),
  })
  .strict();
export type UpdateMemorySettingsRequest = z.infer<typeof UpdateMemorySettingsRequestSchema>;

export const CreateMemoryEntryRequestSchema = z
  .object({
    scope: MemoryEntryScopeSchema,
    key: NonEmptyStringSchema,
    value: z.string(),
    userId: z.string().nullable().optional(),
    agentId: NonEmptyStringSchema.nullable().optional(),
    conversationId: NonEmptyStringSchema.nullable().optional(),
    workspaceId: NonEmptyStringSchema.nullable().optional(),
    source: MemoryEntrySourceSchema.default("manual"),
    confidence: z.number().min(0).max(1).nullable().optional(),
    supportingRuns: z.number().int().nonnegative().optional(),
    ttlTurns: z.number().int().positive().nullable().optional(),
  })
  .strict();
export type CreateMemoryEntryRequest = z.infer<typeof CreateMemoryEntryRequestSchema>;

export const MemoryReviewDecisionRequestSchema = z
  .object({
    reviewedBy: NonEmptyStringSchema.optional(),
  })
  .strict();
export type MemoryReviewDecisionRequest = z.infer<typeof MemoryReviewDecisionRequestSchema>;

export const MemoryDeletePropagationSchema = z
  .object({
    memories: z.boolean(),
    reviewQueue: z.boolean(),
    conversationCache: z.boolean(),
    mcpForget: z.enum(["skipped", "succeeded", "failed"]),
    tombstoneEvent: z.boolean(),
    walCheckpoint: z.boolean(),
    uiCacheKey: NonEmptyStringSchema,
  })
  .strict();
export type MemoryDeletePropagation = z.infer<typeof MemoryDeletePropagationSchema>;

export const MemoryDeleteResponseSchema = z
  .object({
    deleted: z.boolean(),
    item: MemoryEntrySchema.nullable(),
    propagation: MemoryDeletePropagationSchema,
  })
  .strict();
export type MemoryDeleteResponse = z.infer<typeof MemoryDeleteResponseSchema>;

export const MemoryReviewDecisionResponseSchema = z
  .object({
    item: MemoryReviewQueueEntrySchema,
    memory: MemoryEntrySchema.nullable().optional(),
  })
  .strict();
export type MemoryReviewDecisionResponse = z.infer<typeof MemoryReviewDecisionResponseSchema>;

export const MemoryExportMetadataSchema = z
  .object({
    exportedAt: Iso8601Schema,
    count: z.number().int().nonnegative(),
  })
  .strict();
export type MemoryExportMetadata = z.infer<typeof MemoryExportMetadataSchema>;

export const MemoryExportResponseSchema = z
  .object({
    items: z.array(MemoryEntrySchema),
    metadata: MemoryExportMetadataSchema,
  })
  .strict();
export type MemoryExportResponse = z.infer<typeof MemoryExportResponseSchema>;

export const L3MemoryStatusResponseSchema = z
  .object({
    configured: z.boolean(),
    serverId: z.string().nullable(),
    degraded: z.boolean(),
    circuitOpen: z.boolean(),
    installHint: z.string(),
    exampleConfig: z.record(z.string(), z.unknown()),
  })
  .strict();
export type L3MemoryStatusResponse = z.infer<typeof L3MemoryStatusResponseSchema>;
