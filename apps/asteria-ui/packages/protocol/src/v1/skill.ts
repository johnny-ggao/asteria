import { z } from "zod";
import { Iso8601Schema } from "./index";

const NonEmptyStringSchema = z.string().trim().min(1);

export const SkillSourceSchema = z.enum([
  "builtin",
  "profile",
  "workspace",
  "agent-core",
  "plugin",
]);
export type SkillSource = z.infer<typeof SkillSourceSchema>;

export const SkillHookSpecSchema = z
  .object({
    event: NonEmptyStringSchema,
    matcher: NonEmptyStringSchema.optional(),
    command: NonEmptyStringSchema,
  })
  .strict();
export type SkillHookSpec = z.infer<typeof SkillHookSpecSchema>;

export const SkillAssetDirsSchema = z
  .object({
    scripts: z.boolean(),
    references: z.boolean(),
    assets: z.boolean(),
  })
  .strict();
export type SkillAssetDirs = z.infer<typeof SkillAssetDirsSchema>;

export const SkillShadowRefSchema = z
  .object({
    name: NonEmptyStringSchema,
    source: SkillSourceSchema,
  })
  .strict();
export type SkillShadowRef = z.infer<typeof SkillShadowRefSchema>;

export const SkillListItemSchema = z
  .object({
    name: NonEmptyStringSchema,
    description: z.string(),
    filePath: NonEmptyStringSchema,
    baseDir: NonEmptyStringSchema,
    source: SkillSourceSchema,
    modelInvocationEnabled: z.boolean(),
    userInvocable: z.boolean(),
    whenToUse: z.string().optional(),
    version: z.string().optional(),
    allowedTools: z.array(z.string()).optional(),
    argumentHint: z.string().optional(),
    argumentsSchema: z.record(z.string(), z.unknown()).optional(),
    hooks: z.array(SkillHookSpecSchema).optional(),
    context: z.literal("fork").optional(),
    assetDirs: SkillAssetDirsSchema.optional(),
    shadowedBy: SkillShadowRefSchema.optional(),
    shadowedSkills: z.array(SkillShadowRefSchema).optional(),
    unsupportedFields: z.array(z.string()).optional(),
    parseError: z.string().nullable().optional(),
    category: z.string().optional(),
  })
  .strict();
export type SkillListItem = z.infer<typeof SkillListItemSchema>;

export const SkillListResponseSchema = z
  .object({
    items: z.array(SkillListItemSchema),
  })
  .strict();
export type SkillListResponse = z.infer<typeof SkillListResponseSchema>;

export const SkillCatalogSourceSchema = z.enum([
  "local",
  "remote",
  "manual",
  "preinstalled",
]);
export type SkillCatalogSource = z.infer<typeof SkillCatalogSourceSchema>;

export const SkillLifecycleStatusSchema = z.enum([
  "not_installed",
  "installed",
  "outdated",
  "failed",
]);
export type SkillLifecycleStatus = z.infer<typeof SkillLifecycleStatusSchema>;

export const SkillCatalogEntrySchema = z
  .object({
    name: NonEmptyStringSchema,
    description: z.string(),
    version: NonEmptyStringSchema,
    source: SkillCatalogSourceSchema,
    packagePath: NonEmptyStringSchema.optional(),
    homepage: NonEmptyStringSchema.optional(),
    installed: z.boolean(),
    installedVersion: NonEmptyStringSchema.nullable(),
    installedAt: Iso8601Schema.nullable(),
    needsUpdate: z.boolean(),
    lifecycleStatus: SkillLifecycleStatusSchema,
    lastError: z.string().nullable(),
    tags: z.array(z.string()).optional(),
    category: z.string().optional(),
    author: z.string().optional(),
    iconHint: z.string().optional(),
    riskLevel: z.enum(["low", "medium", "high"]).optional(),
    longDescription: z.string().optional(),
    preview: z.string().optional(),
    createdAt: Iso8601Schema,
    updatedAt: Iso8601Schema,
  })
  .strict();
export type SkillCatalogEntry = z.infer<typeof SkillCatalogEntrySchema>;

export const SkillCatalogResponseSchema = z
  .object({
    items: z.array(SkillCatalogEntrySchema),
  })
  .strict();
export type SkillCatalogResponse = z.infer<typeof SkillCatalogResponseSchema>;

export const SaveSkillCatalogRequestSchema = z
  .object({
    name: NonEmptyStringSchema,
    description: z.string(),
    version: NonEmptyStringSchema.optional(),
    source: SkillCatalogSourceSchema.optional(),
    packagePath: NonEmptyStringSchema.optional(),
    homepage: NonEmptyStringSchema.optional(),
  })
  .strict();
export type SaveSkillCatalogRequest = z.infer<typeof SaveSkillCatalogRequestSchema>;

export const ImportSkillCatalogRequestSchema = z
  .object({
    packagePath: NonEmptyStringSchema,
    source: SkillCatalogSourceSchema.optional(),
    homepage: NonEmptyStringSchema.optional(),
  })
  .strict();
export type ImportSkillCatalogRequest = z.infer<typeof ImportSkillCatalogRequestSchema>;

export const SkillDispatchRequestSchema = z
  .object({
    conversationId: NonEmptyStringSchema,
    agentId: NonEmptyStringSchema,
    skill: NonEmptyStringSchema,
    args: z.union([z.string(), z.record(z.string(), z.unknown())]).optional(),
    trigger: z.enum(["slash-command", "ui-button", "skill-tool"]).optional(),
  })
  .strict();
export type SkillDispatchRequest = z.infer<typeof SkillDispatchRequestSchema>;

export const SkillDispatchResponseSchema = z
  .object({
    runId: NonEmptyStringSchema,
    conversationId: NonEmptyStringSchema,
  })
  .strict();
export type SkillDispatchResponse = z.infer<typeof SkillDispatchResponseSchema>;

export const SkillSettingsSchema = z
  .object({
    promptBudgetPercent: z.number().min(0.1).max(10).default(1),
    seedPreinstalled: z.boolean().default(true),
  })
  .strict();
export type SkillSettings = z.infer<typeof SkillSettingsSchema>;

export const InstallFromUrlRequestSchema = z
  .object({
    url: NonEmptyStringSchema,
    name: NonEmptyStringSchema.optional(),
    async: z.boolean().optional(),
  })
  .strict();
export type InstallFromUrlRequest = z.infer<typeof InstallFromUrlRequestSchema>;

export const InstallFromGithubRequestSchema = z
  .object({
    spec: NonEmptyStringSchema,
    name: NonEmptyStringSchema.optional(),
    async: z.boolean().optional(),
  })
  .strict();
export type InstallFromGithubRequest = z.infer<typeof InstallFromGithubRequestSchema>;

export const InstallJobResponseSchema = z
  .object({
    jobId: NonEmptyStringSchema,
  })
  .strict();
export type InstallJobResponse = z.infer<typeof InstallJobResponseSchema>;

export const SkillCategoryCountSchema = z
  .object({
    id: NonEmptyStringSchema,
    label: NonEmptyStringSchema,
    count: z.number().int().nonnegative(),
  })
  .strict();
export type SkillCategoryCount = z.infer<typeof SkillCategoryCountSchema>;

export const SkillCategoriesResponseSchema = z
  .object({
    items: z.array(SkillCategoryCountSchema),
  })
  .strict();
export type SkillCategoriesResponse = z.infer<typeof SkillCategoriesResponseSchema>;

export const InstallJobEventSchema = z
  .object({
    jobId: NonEmptyStringSchema,
    phase: z.enum(["download", "extract", "install"]),
    status: z.enum(["running", "completed", "failed", "cancelled"]),
    percent: z.number().optional(),
    message: z.string().optional(),
    skillName: NonEmptyStringSchema.optional(),
  })
  .strict();
export type InstallJobEvent = z.infer<typeof InstallJobEventSchema>;
