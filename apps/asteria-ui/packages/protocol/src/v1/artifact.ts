import { z } from "zod";
import { Iso8601Schema } from "./index";

const NonEmptyIdSchema = z.string().trim().min(1);
const NullableStringSchema = z.string().nullable();
const MetadataSchema = z.record(z.string(), z.unknown());

export const ArtifactKindSchema = z.enum(["file", "text", "link", "data"]);
export type ArtifactKind = z.infer<typeof ArtifactKindSchema>;

export const ArtifactEntrySchema = z
  .object({
    id: NonEmptyIdSchema,
    runId: NonEmptyIdSchema,
    conversationId: NonEmptyIdSchema,
    agentId: NonEmptyIdSchema,
    kind: ArtifactKindSchema,
    title: z.string().trim().min(1),
    mimeType: NullableStringSchema,
    path: NullableStringSchema,
    url: NullableStringSchema,
    content: NullableStringSchema,
    metadata: MetadataSchema,
    createdAt: Iso8601Schema,
  })
  .strict();
export type ArtifactEntryDto = z.infer<typeof ArtifactEntrySchema>;

export const ArtifactsListResponseSchema = z
  .object({
    items: z.array(ArtifactEntrySchema),
  })
  .strict();
export type ArtifactsListResponse = z.infer<typeof ArtifactsListResponseSchema>;

export const CreateArtifactRequestSchema = z
  .object({
    runId: NonEmptyIdSchema,
    conversationId: NonEmptyIdSchema,
    agentId: NonEmptyIdSchema,
    kind: ArtifactKindSchema,
    title: z.string().trim().min(1),
    mimeType: NullableStringSchema.optional(),
    path: NullableStringSchema.optional(),
    url: NullableStringSchema.optional(),
    content: NullableStringSchema.optional(),
    metadata: MetadataSchema.optional(),
  })
  .strict();
export type CreateArtifactRequest = z.infer<typeof CreateArtifactRequestSchema>;
