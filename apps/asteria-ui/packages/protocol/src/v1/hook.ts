import { z } from "zod";

const NonEmptyStringSchema = z.string().trim().min(1);
const NonnegativeIntegerSchema = z.number().int().nonnegative();

export const HookSourceSchema = z.enum(["bundled", "managed", "workspace", "package"]);
export type HookSource = z.infer<typeof HookSourceSchema>;

export const HookFailurePolicySchema = z.enum(["fail-open", "fail-closed"]);
export type HookFailurePolicy = z.infer<typeof HookFailurePolicySchema>;

export const HookEventNameSchema = z.enum([
  "SessionStart",
  "UserPromptSubmit",
  "PreToolUse",
  "PermissionRequest",
  "PostToolUse",
  "PreCompact",
  "PostCompact",
  "Stop",
]);
export type HookEventName = z.infer<typeof HookEventNameSchema>;

export const HookListItemSchema = z
  .object({
    name: NonEmptyStringSchema,
    description: z.string(),
    source: HookSourceSchema,
    events: z.array(HookEventNameSchema),
    enabled: z.boolean(),
    eligible: z.boolean(),
    reasons: z.array(z.string()),
    loadError: z.string().optional(),
  })
  .strict();
export type HookListItem = z.infer<typeof HookListItemSchema>;

const HookConflictSideSchema = z
  .object({
    source: HookSourceSchema,
    baseDir: NonEmptyStringSchema,
  })
  .strict();

export const HookDiscoveryConflictSchema = z
  .object({
    name: NonEmptyStringSchema,
    selected: HookConflictSideSchema,
    ignored: HookConflictSideSchema,
  })
  .strict();
export type HookDiscoveryConflict = z.infer<typeof HookDiscoveryConflictSchema>;

export const HookInfoSchema = HookListItemSchema.extend({
  baseDir: NonEmptyStringSchema,
  handlerPath: NonEmptyStringSchema,
  conflicts: z.array(HookDiscoveryConflictSchema),
}).strict();
export type HookInfo = z.infer<typeof HookInfoSchema>;

export const HookListResponseSchema = z
  .object({
    items: z.array(HookListItemSchema),
  })
  .strict();
export type HookListResponse = z.infer<typeof HookListResponseSchema>;

export const HookCheckResponseSchema = z
  .object({
    enabled: z.boolean(),
    discovered: NonnegativeIntegerSchema,
    active: NonnegativeIntegerSchema,
    ineligible: NonnegativeIntegerSchema,
    loadFailed: NonnegativeIntegerSchema,
    items: z.array(HookListItemSchema),
  })
  .strict();
export type HookCheckResponse = z.infer<typeof HookCheckResponseSchema>;

export const HookReloadResponseSchema = z
  .object({
    loaded: NonnegativeIntegerSchema,
    skipped: NonnegativeIntegerSchema,
    failed: NonnegativeIntegerSchema,
  })
  .strict();
export type HookReloadResponse = z.infer<typeof HookReloadResponseSchema>;

export const EnableHookRequestSchema = z
  .object({
    source: HookSourceSchema.optional(),
    timeoutMs: z.number().optional(),
    priority: z.number().optional(),
    failurePolicy: HookFailurePolicySchema.optional(),
    env: z.record(z.string(), z.string()).optional(),
  })
  .strict();
export type EnableHookRequest = z.infer<typeof EnableHookRequestSchema>;

export const EnableHookResponseSchema = z
  .object({
    ok: z.boolean(),
    hook: HookInfoSchema.nullable(),
  })
  .strict();
export type EnableHookResponse = z.infer<typeof EnableHookResponseSchema>;

export const DisableHookResponseSchema = z
  .object({
    ok: z.boolean(),
  })
  .strict();
export type DisableHookResponse = z.infer<typeof DisableHookResponseSchema>;

export const HookEntryConfigSchema = z
  .object({
    enabled: z.boolean().optional(),
    source: HookSourceSchema.optional(),
    timeoutMs: z.number().optional(),
    failurePolicy: HookFailurePolicySchema.optional(),
    priority: z.number().optional(),
  })
  .strict();
export type HookEntryConfig = z.infer<typeof HookEntryConfigSchema>;

export const HookLoadConfigSchema = z
  .object({
    managedDir: z.string().optional(),
    workspaceDirName: z.string().optional(),
    extraDirs: z.array(z.string()).optional(),
  })
  .strict();
export type HookLoadConfig = z.infer<typeof HookLoadConfigSchema>;

export const HooksConfigSchema = z
  .object({
    internal: z
      .object({
        enabled: z.boolean(),
        entries: z.record(z.string(), HookEntryConfigSchema),
        load: HookLoadConfigSchema,
      })
      .strict(),
  })
  .strict();
export type HooksConfig = z.infer<typeof HooksConfigSchema>;

export const HookConfigPatchRequestSchema = z
  .object({
    enabled: z.boolean().optional(),
    load: HookLoadConfigSchema.pick({ managedDir: true }).optional(),
  })
  .strict();
export type HookConfigPatchRequest = z.infer<typeof HookConfigPatchRequestSchema>;

export const HookConfigResponseSchema = z
  .object({
    config: HooksConfigSchema,
  })
  .strict();
export type HookConfigResponse = z.infer<typeof HookConfigResponseSchema>;
