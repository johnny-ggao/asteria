import { z } from "zod";

const NonEmptyStringSchema = z.string().trim().min(1);

export const AiSearchItemTypeSchema = z.enum([
  "artifact",
  "memory",
  "message",
  "conversation",
]);
export type AiSearchItemType = z.infer<typeof AiSearchItemTypeSchema>;

export const AiSearchItemSchema = z
  .object({
    id: NonEmptyStringSchema,
    type: AiSearchItemTypeSchema,
    title: z.string(),
    snippet: z.string(),
    score: z.number(),
    agentId: NonEmptyStringSchema,
    conversationId: NonEmptyStringSchema.optional(),
    messageId: NonEmptyStringSchema.optional(),
    memoryId: NonEmptyStringSchema.optional(),
    artifactId: NonEmptyStringSchema.optional(),
    runId: NonEmptyStringSchema.optional(),
  })
  .strict();
export type AiSearchItem = z.infer<typeof AiSearchItemSchema>;

export const AiSearchResponseSchema = z
  .object({
    query: NonEmptyStringSchema,
    items: z.array(AiSearchItemSchema),
  })
  .strict();
export type AiSearchResponse = z.infer<typeof AiSearchResponseSchema>;

export const AiSearchSourcesEventDataSchema = AiSearchResponseSchema;
export type AiSearchSourcesEventData = z.infer<typeof AiSearchSourcesEventDataSchema>;

export const AiSearchDeltaEventDataSchema = z
  .object({
    text: NonEmptyStringSchema,
  })
  .strict();
export type AiSearchDeltaEventData = z.infer<typeof AiSearchDeltaEventDataSchema>;

export const AiSearchDoneEventDataSchema = z
  .object({
    answer: z.string(),
  })
  .strict();
export type AiSearchDoneEventData = z.infer<typeof AiSearchDoneEventDataSchema>;
