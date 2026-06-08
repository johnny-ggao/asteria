import { z } from "zod";
import type { BrandedId } from "@vulture/common";
import { Iso8601Schema, type Iso8601 } from "./index";

export type WorkspaceId = BrandedId<"WorkspaceId">;

const SlugSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/);

export const WorkspaceSchema = z.object({
  id: SlugSchema,
  name: z.string().min(1),
  path: z.string().min(1),
  createdAt: Iso8601Schema,
  updatedAt: Iso8601Schema,
});
export type WorkspaceDto = z.infer<typeof WorkspaceSchema>;

export type Workspace = Omit<
  z.infer<typeof WorkspaceSchema>,
  "id" | "createdAt" | "updatedAt"
> & {
  id: WorkspaceId;
  createdAt: Iso8601;
  updatedAt: Iso8601;
};

export const WorkspaceListResponseSchema = z
  .object({
    items: z.array(WorkspaceSchema),
  })
  .strict();
export type WorkspaceListResponse = z.infer<typeof WorkspaceListResponseSchema>;

export const SaveWorkspaceRequestSchema = z
  .object({
    id: SlugSchema,
    name: z.string().min(1),
    path: z.string().min(1),
  })
  .strict();

export type SaveWorkspaceRequest = z.infer<typeof SaveWorkspaceRequestSchema>;
