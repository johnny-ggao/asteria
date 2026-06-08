import { z } from "zod";
import type { BrandedId } from "@vulture/common";
import { Iso8601Schema, type Iso8601 } from "./index";
import { type AgentId } from "./agent";


export type ConversationId = BrandedId<"ConversationId">;
export type MessageId = BrandedId<"MessageId">;
export type RunId = BrandedId<"RunId">;

export const ConversationPermissionModeSchema = z.enum([
  "default",
  "read_only",
  "auto_review",
  "full_access",
]);
export type ConversationPermissionMode = z.infer<typeof ConversationPermissionModeSchema>;

const ConversationPermissionModeInputSchema = z.preprocess(
  (value) => (value === "policy" ? "default" : value),
  ConversationPermissionModeSchema,
);

export const ConversationSchema = z.object({
  id: z.string().min(1),
  agentId: z.string().min(1),
  title: z.string(),
  permissionMode: ConversationPermissionModeSchema,
  /**
   * Per-conversation working directory override. When set, file-touching
   * tools (read / grep / glob / lsp.*) and the @-mention file picker resolve
   * paths against this directory instead of the agent's default workspace.
   * Set ad-hoc via the composer chip; null on every freshly created
   * conversation (the user picks afresh per chat).
   */
  workingDirectory: z.string().nullable(),
  /**
   * ADR-0008 conversation-level sticky model override — a fully-qualified
   * "connectionId/model" ref, or a bare model id the backend resolves against
   * the connection catalog. null = no override (the run falls back to the
   * agent's model). Set via the composer ModelPicker; persisted per-conversation.
   */
  modelRef: z.string().nullable(),
  /**
   * Whether this conversation is pinned by the user.
   * Non-optional: gateway always emits this field (defaults to false).
   */
  pinned: z.boolean(),
  /**
   * Whether this conversation is archived.
   * Non-optional: gateway always emits this field (defaults to false).
   */
  archived: z.boolean(),
  createdAt: Iso8601Schema,
  updatedAt: Iso8601Schema,
});
export type ConversationDto = z.infer<typeof ConversationSchema>;

export type Conversation = Omit<
  z.infer<typeof ConversationSchema>,
  "id" | "agentId" | "createdAt" | "updatedAt"
> & {
  id: ConversationId;
  agentId: AgentId;
  createdAt: Iso8601;
  updatedAt: Iso8601;
};

export const MessageRoleSchema = z.enum(["user", "assistant", "system"]);
export type MessageRole = z.infer<typeof MessageRoleSchema>;

export const AttachmentKindSchema = z.enum(["image", "file"]);
export type AttachmentKind = z.infer<typeof AttachmentKindSchema>;

export const MessageAttachmentSchema = z.object({
  id: z.string().min(1),
  blobId: z.string().min(1),
  kind: AttachmentKindSchema,
  displayName: z.string().min(1),
  mimeType: z.string().min(1),
  sizeBytes: z.number().int().nonnegative(),
  contentUrl: z.string().min(1),
  createdAt: Iso8601Schema,
});
export type MessageAttachmentDto = z.infer<typeof MessageAttachmentSchema>;

export type MessageAttachment = Omit<
  z.infer<typeof MessageAttachmentSchema>,
  "createdAt"
> & {
  createdAt: Iso8601;
};

export const MessagePartDtoSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string().min(1) }),
  z.object({ type: z.literal("reasoning"), text: z.string().min(1) }),
  z.object({
    type: z.literal("tool-call"),
    callId: z.string().min(1),
    name: z.string().min(1),
    input: z.unknown(),
    output: z.unknown().optional(),
    errorText: z.string().optional(),
    state: z.enum(["input-available", "output-available", "output-error"]),
  }),
  z.object({
    type: z.literal("subagent"),
    subRunId: z.string(),
    agent: z.string(),
    task: z.string(),
    status: z.enum(["running", "done", "error"]),
    durationMs: z.number().int().nonnegative().optional(),
    finalNote: z.string().optional(),
  }),
]);
export type MessagePartDto = z.infer<typeof MessagePartDtoSchema>;

export const MessageSchema = z.object({
  id: z.string().min(1),
  conversationId: z.string().min(1),
  role: MessageRoleSchema,
  content: z.string(),
  runId: z.string().min(1).nullable(),
  createdAt: Iso8601Schema,
  attachments: z.array(MessageAttachmentSchema).default([]),
  parts: z.array(MessagePartDtoSchema).optional(),
  runDurationMs: z.number().int().nonnegative().optional(),
  tokenTotal: z.number().int().nonnegative().optional(),
});
export type MessageDto = Omit<z.infer<typeof MessageSchema>, "attachments"> & {
  attachments?: MessageAttachmentDto[];
};

export type Message = Omit<
  z.infer<typeof MessageSchema>,
  "id" | "conversationId" | "runId" | "createdAt"
> & {
  id: MessageId;
  conversationId: ConversationId;
  runId: RunId | null;
  createdAt: Iso8601;
  attachments: MessageAttachment[];
};

/**
 * Extended conversation shape returned in list responses.
 * Adds gateway-aggregated summary fields (never computed on the frontend).
 * The single-conversation GET endpoint still returns plain ConversationSchema.
 */
export const ConversationListItemSchema = ConversationSchema.extend({
  /** Number of messages in this conversation (gateway-aggregated). */
  messageCount: z.number().int().nonnegative(),
  /** Total word count across all messages (gateway-aggregated). */
  wordCount: z.number().int().nonnegative(),
  /** Last-message preview text; empty string when the conversation has no messages. */
  preview: z.string(),
});
export type ConversationListItemDto = z.infer<typeof ConversationListItemSchema>;

export const ConversationListResponseSchema = z
  .object({
    items: z.array(ConversationListItemSchema),
  })
  .strict();
export type ConversationListResponse = z.infer<typeof ConversationListResponseSchema>;

export const MessageListResponseSchema = z
  .object({
    items: z.array(MessageSchema),
  })
  .strict();
export type MessageListResponse = z.infer<typeof MessageListResponseSchema>;

export const CreateConversationRequestSchema = z
  .object({
    agentId: z.string().min(1),
    /** Optional client-proposed id (e.g. conv-uuid) so workflows and CRUD share one key. */
    id: z.string().min(1).max(128).optional(),
    title: z.string().optional(),
    permissionMode: ConversationPermissionModeInputSchema.default("default"),
    workingDirectory: z.string().nullable().optional(),
  })
  .strict();
export type CreateConversationRequest = {
  agentId: string;
  id?: string;
  title?: string;
  permissionMode?: ConversationPermissionMode;
  workingDirectory?: string | null;
};

export const UpdateConversationRequestSchema = z
  .object({
    permissionMode: ConversationPermissionModeInputSchema.optional(),
    /**
     * Pass an absolute path to set / change the conversation's working
     * directory; pass null to clear it (falls back to the agent's default
     * workspace). Omit the field entirely to leave the current value alone.
     */
    workingDirectory: z.string().nullable().optional(),
    /**
     * ADR-0008 sticky model override. Pass "connectionId/model" (or a bare
     * model id) to set it, null to clear it (the run falls back to the agent's
     * model). Omit the field to leave the current value unchanged.
     */
    modelRef: z.string().nullable().optional(),
    /** Pin or unpin this conversation. */
    pinned: z.boolean().optional(),
    /** Archive or unarchive this conversation. */
    archived: z.boolean().optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.permissionMode !== undefined ||
      value.workingDirectory !== undefined ||
      value.modelRef !== undefined ||
      value.pinned !== undefined ||
      value.archived !== undefined,
    { message: "at least one field is required" },
  );
export type UpdateConversationRequest = z.infer<typeof UpdateConversationRequestSchema>;

/**
 * Deterministic short-term working-memory budget breakdown for the /context
 * diagnostic view. All four numbers are pure static-table derivations on the
 * backend (CTX-04 red line): windowTokens from the conversation's model context
 * window, ratio the fixed 0.5 short-term split, budgetTokens = window * ratio,
 * and usedTokens a cl100k_base count over the retained (post-summary) history —
 * NEVER read from live run usage.
 */
export const ConversationBudgetViewSchema = z
  .object({
    windowTokens: z.number().int().nonnegative(),
    ratio: z.number(),
    usedTokens: z.number().int().nonnegative(),
    budgetTokens: z.number().int().nonnegative(),
  })
  .strict();
export type ConversationBudgetView = z.infer<typeof ConversationBudgetViewSchema>;

/** A single compact skill-index entry (name + when_to_use) in scope for the conversation. */
export const SkillIndexEntrySchema = z
  .object({
    name: z.string(),
    whenToUse: z.string(),
  })
  .strict();
export type SkillIndexEntry = z.infer<typeof SkillIndexEntrySchema>;

/** Overview of the retained (post-summary recent) turns the model still carries. */
export const RetainedTurnsViewSchema = z
  .object({
    count: z.number().int().nonnegative(),
  })
  .strict();
export type RetainedTurnsView = z.infer<typeof RetainedTurnsViewSchema>;

export const ConversationContextResponseSchema = z
  .object({
    conversationId: z.string().min(1),
    summary: z.string(),
    summarizedThroughMessageId: z.string().min(1).nullable(),
    rawItemCount: z.number().int().nonnegative(),
    updatedAt: Iso8601Schema.nullable(),
    budget: ConversationBudgetViewSchema,
    skillIndex: z.array(SkillIndexEntrySchema),
    retainedTurns: RetainedTurnsViewSchema,
  })
  .strict();
export type ConversationContextResponse = z.infer<typeof ConversationContextResponseSchema>;

export const PostMessageRequestSchema = z
  .object({
    input: z.string().min(1),
    attachmentIds: z.array(z.string().min(1)).max(10).optional(),
  })
  .strict();
export type PostMessageRequest = z.infer<typeof PostMessageRequestSchema>;

export const ActiveSkillPinRequestSchema = z
  .object({
    skillName: z.string().min(1).nullable(),
  })
  .strict();
export type ActiveSkillPinRequest = z.infer<typeof ActiveSkillPinRequestSchema>;

export const ActiveSkillPinResponseSchema = z
  .object({
    skillName: z.string().min(1).nullable(),
  })
  .strict();
export type ActiveSkillPinResponse = z.infer<typeof ActiveSkillPinResponseSchema>;
