import { z } from "zod";
import { WorkspaceSchema } from "./workspace";

// M-A: Project is a read-view alias over WorkspaceSchema.
// Zero new fields, zero migration, zero drift (ratified 2026-05-19).
// Write endpoints (create/delete) are OQ-6 deferred — intentionally absent.
export const ProjectSchema = WorkspaceSchema;
export type ProjectDto = z.infer<typeof ProjectSchema>;

export const ProjectListResponseSchema = z
  .object({
    items: z.array(ProjectSchema),
  })
  .strict();
export type ProjectListResponse = z.infer<typeof ProjectListResponseSchema>;
