import { z } from "zod";
import { MessageSchema } from "./conversation";
import { Iso8601Schema } from "./index";

const NonEmptyStringSchema = z.string().trim().min(1);

export const SubagentSessionStatusSchema = z.enum([
  "active",
  "completed",
  "failed",
  "cancelled",
]);
export type SubagentSessionStatus = z.infer<typeof SubagentSessionStatusSchema>;

export const SubagentPendingApprovalSchema = z
  .object({
    runId: NonEmptyStringSchema,
    callId: NonEmptyStringSchema,
    tool: NonEmptyStringSchema,
    reason: z.string(),
    approvalToken: z.string(),
    seq: z.number().int().nonnegative(),
  })
  .strict();
export type SubagentPendingApproval = z.infer<typeof SubagentPendingApprovalSchema>;

export const SubagentSessionSchema = z
  .object({
    id: NonEmptyStringSchema,
    parentConversationId: NonEmptyStringSchema,
    parentRunId: NonEmptyStringSchema,
    agentId: NonEmptyStringSchema,
    conversationId: NonEmptyStringSchema,
    label: NonEmptyStringSchema,
    title: z.string().nullable(),
    task: z.string().nullable(),
    status: SubagentSessionStatusSchema,
    messageCount: z.number().int().nonnegative(),
    resultSummary: z.string().nullable(),
    resultMessageId: NonEmptyStringSchema.nullable(),
    completedAt: Iso8601Schema.nullable(),
    lastError: z.string().nullable(),
    pendingApprovals: z.array(SubagentPendingApprovalSchema),
    createdAt: Iso8601Schema,
    updatedAt: Iso8601Schema,
  })
  .strict();
export type SubagentSession = z.infer<typeof SubagentSessionSchema>;

export const SubagentSessionListResponseSchema = z
  .object({
    items: z.array(SubagentSessionSchema),
  })
  .strict();
export type SubagentSessionListResponse = z.infer<typeof SubagentSessionListResponseSchema>;

export const SubagentSessionMessagesResponseSchema = z
  .object({
    session: SubagentSessionSchema,
    items: z.array(MessageSchema),
  })
  .strict();
export type SubagentSessionMessagesResponse = z.infer<typeof SubagentSessionMessagesResponseSchema>;

export interface ListSubagentSessionsFilter {
  parentConversationId?: string;
  parentRunId?: string;
  agentId?: string;
  limit?: number;
}
