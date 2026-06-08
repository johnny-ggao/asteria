import { z } from "zod";
import { ArtifactEntrySchema } from "./artifact";
import { MessageSchema } from "./conversation";
import { AppErrorSchema } from "./error";
import { Iso8601Schema } from "./index";
import { SubagentSessionSchema } from "./subagentSession";

const NonEmptyIdSchema = z.string().trim().min(1);

export const TokenUsageSchema = z
  .object({
    inputTokens: z.number().int().nonnegative(),
    outputTokens: z.number().int().nonnegative(),
    totalTokens: z.number().int().nonnegative(),
    cacheReadTokens: z.number().int().nonnegative().optional(),
    cacheWriteTokens: z.number().int().nonnegative().optional(),
  })
  .strict();
export type TokenUsageDto = z.infer<typeof TokenUsageSchema>;

export const RunResourceStatusSchema = z.enum([
  "queued",
  "running",
  "recoverable",
  "succeeded",
  "failed",
  "cancelled",
]);
export type RunStatus = z.infer<typeof RunResourceStatusSchema>;

export const RunLogStatusFilterSchema = z.enum([
  ...RunResourceStatusSchema.options,
  "active",
]);
export type RunLogStatusFilter = z.infer<typeof RunLogStatusFilterSchema>;

export const RunResourceSchema = z
  .object({
    id: NonEmptyIdSchema,
    conversationId: NonEmptyIdSchema,
    agentId: NonEmptyIdSchema,
    status: RunResourceStatusSchema,
    triggeredByMessageId: NonEmptyIdSchema,
    resultMessageId: NonEmptyIdSchema.nullable(),
    startedAt: Iso8601Schema,
    endedAt: Iso8601Schema.nullable(),
    error: AppErrorSchema.nullable(),
    usage: TokenUsageSchema.nullable(),
  })
  .strict();
export type RunDto = z.infer<typeof RunResourceSchema>;

export const RunLogSummarySchema = z
  .object({
    run: RunResourceSchema,
    conversationTitle: z.string().nullable(),
    model: z.string().nullable(),
    eventCount: z.number().int().nonnegative(),
    toolCallCount: z.number().int().nonnegative(),
    approvalCount: z.number().int().nonnegative(),
    artifactCount: z.number().int().nonnegative(),
    subagentCount: z.number().int().nonnegative(),
  })
  .strict();
export type RunLogSummaryDto = z.infer<typeof RunLogSummarySchema>;

export const RunLogsListResponseSchema = z
  .object({
    items: z.array(RunLogSummarySchema),
    nextOffset: z.number().int().nonnegative().nullable(),
  })
  .strict();
export type RunLogsListResponse = z.infer<typeof RunLogsListResponseSchema>;

export const RunTraceEventSchema = z
  .object({
    type: NonEmptyIdSchema,
    runId: NonEmptyIdSchema,
    workflowRunId: NonEmptyIdSchema,
    seq: z.number().int().nonnegative(),
    createdAt: Iso8601Schema,
    stage: z.string(),
    source: z.string(),
    payload: z.unknown().optional(),
  })
  .catchall(z.unknown());
export type RunTraceEventDto = z.infer<typeof RunTraceEventSchema>;

export const RunTraceResponseSchema = z
  .object({
    run: RunResourceSchema,
    messages: z.array(MessageSchema),
    events: z.array(RunTraceEventSchema),
    recovery: z.unknown().nullable(),
    subagentSessions: z.array(SubagentSessionSchema),
    artifacts: z.array(ArtifactEntrySchema),
  })
  .strict();
export type RunTraceResponse = z.infer<typeof RunTraceResponseSchema>;
