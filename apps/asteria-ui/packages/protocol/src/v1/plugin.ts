import { z } from "zod";

const NonEmptyStringSchema = z.string().trim().min(1);

/** Where a plugin was discovered: `user` = profile_dir/plugins, `bundled` = shipped with the app. */
export const PluginSourceSchema = z.enum(["bundled", "user"]);
export type PluginSource = z.infer<typeof PluginSourceSchema>;

/**
 * Which declarative contribution kinds the plugin actually ships (files present
 * on disk — not merely declared in the manifest, whose fields all have default
 * paths).
 */
export const PluginContributionsSchema = z
  .object({
    skills: z.boolean(),
    mcp: z.boolean(),
    prompt: z.boolean(),
  })
  .strict();
export type PluginContributions = z.infer<typeof PluginContributionsSchema>;

export const PluginSchema = z
  .object({
    id: NonEmptyStringSchema,
    name: NonEmptyStringSchema,
    version: z.string(),
    description: z.string(),
    author: z.string(),
    icon: z.string().nullable(),
    category: z.string(),
    tags: z.array(z.string()),
    source: PluginSourceSchema,
    enabled: z.boolean(),
    // Non-null when discovery / manifest parsing failed (fail-soft): the plugin
    // is still listed so the UI can surface the error and let the user remove it.
    error: z.string().nullable(),
    contributions: PluginContributionsSchema,
  })
  .strict();
export type Plugin = z.infer<typeof PluginSchema>;

export const PluginListResponseSchema = z
  .object({ items: z.array(PluginSchema) })
  .strict();
export type PluginListResponse = z.infer<typeof PluginListResponseSchema>;

/** Declared permissions (manifest), surfaced read-only in the detail view. */
export const PluginPermissionsSchema = z
  .object({
    promptInjection: z.boolean(),
    network: z.boolean(),
    filesystem: z.boolean(),
  })
  .strict();
export type PluginPermissions = z.infer<typeof PluginPermissionsSchema>;

/**
 * The concrete contributions a plugin ships — names, not just the booleans in
 * the list view. `agents` stays an empty array until agents become a plugin
 * contribution (ADR-0015 stage 2); keeping the field now fixes the wire shape.
 */
export const PluginContributionDetailSchema = z
  .object({
    skills: z.array(z.string()),
    mcpServers: z.array(z.string()),
    agents: z.array(z.string()),
    prompt: z.boolean(),
  })
  .strict();
export type PluginContributionDetail = z.infer<typeof PluginContributionDetailSchema>;

export const PluginDetailSchema = PluginSchema.extend({
  permissions: PluginPermissionsSchema,
  contributionDetail: PluginContributionDetailSchema,
}).strict();
export type PluginDetail = z.infer<typeof PluginDetailSchema>;
