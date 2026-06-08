import { z } from "zod";
import type { BrandedId } from "@vulture/common";
import { AgentToolNameSchema, AgentToolPresetSchema } from "./agent";

export type ToolName = BrandedId<"ToolName">;

export const ToolSchema = z.object({
  name: z.string().min(1),
  description: z.string(),
  inputSchema: z.unknown(),
  requiresApproval: z.boolean(),
  idempotent: z.boolean(),
});
export type Tool = Omit<z.infer<typeof ToolSchema>, "name"> & { name: ToolName };

export const ApprovalDecisionSchema = z.enum(["allow", "deny"]);
export type ApprovalDecision = z.infer<typeof ApprovalDecisionSchema>;

export const ApprovalSchema = z.object({
  token: z.string().min(1),
  decision: ApprovalDecisionSchema,
  at: z.string().min(1),
});
export type Approval = z.infer<typeof ApprovalSchema>;

export const ToolRiskSchema = z.enum(["safe", "approval", "dangerous"]);
export type ToolRisk = z.infer<typeof ToolRiskSchema>;

export const ToolSourceSchema = z.enum(["core", "plugin", "mcp", "skill"]);
export type ToolSource = z.infer<typeof ToolSourceSchema>;

export const ToolCategorySchema = z.enum([
  "runtime",
  "browser",
  "fs",
  "workspace",
  "web",
  "sessions",
  "memory",
  "agents",
  "lsp",
]);
export type ToolCategory = z.infer<typeof ToolCategorySchema>;

export const ToolAvailabilitySchema = z.enum([
  "available",
  "disabled",
  "missing",
  "installable",
  "load_required",
]);
export type ToolAvailability = z.infer<typeof ToolAvailabilitySchema>;

export const ToolVisibilitySchema = z.enum([
  "direct",
  "searchable",
  "hidden",
  "installable",
]);
export type ToolVisibility = z.infer<typeof ToolVisibilitySchema>;

export const ToolGroundingSchema = z.string().min(1);
export type ToolGrounding = z.infer<typeof ToolGroundingSchema>;

const SkillSourceForToolSchema = z.enum([
  "builtin",
  "profile",
  "workspace",
  "agent-core",
]);

const SkillShadowRefForToolSchema = z
  .object({
    name: z.string().min(1),
    source: SkillSourceForToolSchema,
  })
  .strict();

export const ToolCatalogItemSchema = z
  .object({
    id: AgentToolNameSchema,
    label: z.string().min(1),
    description: z.string(),
    source: ToolSourceSchema,
    category: ToolCategorySchema,
    risk: ToolRiskSchema,
    idempotent: z.boolean(),
    sdkName: z.string().min(1),
    inputSchema: z.unknown(),
    availability: ToolAvailabilitySchema,
    availabilityReason: z.string().min(1).nullable(),
    visibility: ToolVisibilitySchema,
    searchText: z.string(),
    intents: z.array(z.string().min(1)),
    preferOver: z.array(z.string().min(1)),
    grounding: ToolGroundingSchema.nullable(),
    skillName: z.string().min(1).optional(),
    declaredTools: z.array(z.string().min(1)).optional(),
    impliedTools: z.array(z.string().min(1)).optional(),
    loadRequired: z.boolean().optional(),
    skillInstalled: z.boolean().optional(),
    skillEnabledForAgent: z.boolean().optional(),
    skillSource: SkillSourceForToolSchema.optional(),
    skillShadowedBy: SkillShadowRefForToolSchema.optional(),
    skillShadowedSkills: z.array(SkillShadowRefForToolSchema).optional(),
  })
  .strict();
export type ToolCatalogItem = z.infer<typeof ToolCatalogItemSchema>;

export const ToolCatalogGroupSchema = z
  .object({
    id: ToolCategorySchema,
    label: z.string().min(1),
    items: z.array(ToolCatalogItemSchema),
  })
  .strict();
export type ToolCatalogGroup = z.infer<typeof ToolCatalogGroupSchema>;

export const ToolPresetSummarySchema = z
  .object({
    id: AgentToolPresetSchema,
    label: z.string().min(1),
    tools: z.array(AgentToolNameSchema),
  })
  .strict();
export type ToolPresetSummary = z.infer<typeof ToolPresetSummarySchema>;

export const ToolCatalogResponseSchema = z
  .object({
    groups: z.array(ToolCatalogGroupSchema),
    presets: z.array(ToolPresetSummarySchema),
  })
  .strict();
export type ToolCatalogResponse = z.infer<typeof ToolCatalogResponseSchema>;

export const WorkspaceFileRefSchema = z
  .object({
    kind: z.literal("workspace_file"),
    path: z.string().min(1),
  })
  .strict();
export type WorkspaceFileRef = z.infer<typeof WorkspaceFileRefSchema>;
