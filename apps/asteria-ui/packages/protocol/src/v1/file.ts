import { z } from "zod";

const NonEmptyStringSchema = z.string().min(1);

export const FilesListResponseSchema = z
  .object({
    paths: z.array(NonEmptyStringSchema),
    truncated: z.boolean(),
  })
  .strict();
export type FilesListResponse = z.infer<typeof FilesListResponseSchema>;

export const FileContentResponseSchema = z
  .object({
    path: NonEmptyStringSchema,
    content: z.string().nullable(),
    mimeType: NonEmptyStringSchema,
    sizeBytes: z.number().int().nonnegative(),
  })
  .strict();
export type FileContentResponse = z.infer<typeof FileContentResponseSchema>;
