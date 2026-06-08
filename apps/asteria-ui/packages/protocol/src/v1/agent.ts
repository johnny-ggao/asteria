import { z } from "zod";
import type { BrandedId } from "@vulture/common";
import { Iso8601Schema, type Iso8601 } from "./index";
import { WorkspaceSchema, SaveWorkspaceRequestSchema } from "./workspace";

export type AgentId = BrandedId<"AgentId">;

export const AgentToneSchema = z.enum(["rigorous", "neutral", "direct", "warm"]);
export type AgentTone = z.infer<typeof AgentToneSchema>;

export const AgentToolNameSchema = z.string().trim().min(1);
export type AgentToolName = z.infer<typeof AgentToolNameSchema>;

export const AgentToolPresetSchema = z.string().trim().min(1);
export type AgentToolPreset = z.infer<typeof AgentToolPresetSchema>;

export const ReasoningLevelSchema = z.enum(["low", "medium", "high"]);
export type ReasoningLevel = z.infer<typeof ReasoningLevelSchema>;

/**
 * Unified thinking level — mirrors pydantic-ai `ModelSettings.thinking`
 * (boolean | 'minimal'|'low'|'medium'|'high'|'xhigh'). The backend keeps the
 * full six-tier expressiveness; the desktop UI simplifies this to a single
 * boolean "思考模式" toggle (ON → "xhigh", OFF → field omitted).
 */
export const ThinkingLevelSchema = z.union([
  z.boolean(),
  z.enum(["minimal", "low", "medium", "high", "xhigh"]),
]);
export type ThinkingLevel = z.infer<typeof ThinkingLevelSchema>;

const SlugSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/);
const SkillNameSchema = z.string().min(1);

export const AgentSkillBindingSchema = z
  .object({
    name: SkillNameSchema,
    version: z.string().min(1),
  })
  .strict();
export type AgentSkillBinding = z.infer<typeof AgentSkillBindingSchema>;

/**
 * Wire shape for the optional agent creation source.
 * When present, `packId` identifies the agent-pack that seeded this agent's
 * workspace (D-01).  The inner `.strict()` rejects unrecognised fields so
 * pack-specific metadata cannot leak through the wire contract.
 */
export const AgentCreateSourceSchema = z
  .object({
    packId: z.string().min(1),
  })
  .strict();
export type AgentCreateSource = z.infer<typeof AgentCreateSourceSchema>;

/**
 * Where an agent was discovered: "user" (profile_dir/agents, editable) or
 * "plugin" (read-only, shipped by a plugin — ADR-0015 stage 2). Distinct from
 * AgentCreateSource above, which is the agent-pack that seeded a create.
 */
export const AgentSourceSchema = z.enum(["user", "plugin"]);
export type AgentSource = z.infer<typeof AgentSourceSchema>;

export const AgentSchema = z.object({
  id: SlugSchema,
  name: z.string().min(1),
  description: z.string(),
  // Gateway normalizes persisted refs to provider/model where possible, but legacy
  // and user-entered values remain valid strings.
  model: z.string().min(1),
  reasoning: ReasoningLevelSchema,
  tools: z.array(AgentToolNameSchema),
  toolPreset: AgentToolPresetSchema,
  toolInclude: z.array(AgentToolNameSchema),
  toolExclude: z.array(AgentToolNameSchema),
  skills: z.array(AgentSkillBindingSchema).optional(),
  /**
   * Per-agent plugin allowlist (ADR-0015 stage 2). Tri-state:
   * - `null` / absent ⇒ unconfigured: the agent sees every globally-enabled
   *   plugin (no regression for agents created before this field existed).
   * - a list ⇒ only these plugin ids take effect for this agent.
   * - `[]` ⇒ the agent uses no plugins.
   * The effective set is always intersected with the profile-wide enabled
   * plugins (plugins.json deny-list stays the master switch).
   */
  plugins: z.array(z.string().min(1)).nullable().optional(),
  /**
   * Allowlist of worker agent IDs this agent can dispatch tasks to.
   * Empty array means no workers are configured (manager-only or standalone).
   */
  workers: z.array(SlugSchema).default([]),
  workspace: WorkspaceSchema,
  instructions: z.string().min(1),
  /**
   * Optional avatar identifier owned by the client (e.g. preset key).
   * The gateway treats this opaquely; presets and rendering live in
   * the desktop app.
   */
  avatar: z.string().optional(),
  /**
   * Whether the agent is currently using a gateway-managed private workspace.
   * When true, the UI may show the coding-agent banner prompting the user to
   * point the agent at a real repository.
   */
  isPrivateWorkspace: z.boolean().optional(),
  tone: AgentToneSchema.optional(),
  /**
   * Unified thinking level (six tiers or boolean). The desktop UI shows this as
   * a single boolean "思考模式" toggle — any truthy value renders the toggle ON.
   */
  thinking: ThinkingLevelSchema.optional(),
  author: z.string().trim().min(1).max(120).optional(),
  version: z.string().trim().min(1).max(40).optional(),
  // Discovery source; absent ⇒ "user". Plugin agents are read-only (ADR-0015).
  source: AgentSourceSchema.optional(),
  /**
   * ADR-0015 stage 3: derived by the backend (`source === "plugin" && !standalone`).
   * True ⇒ the agent is a worker — hidden from the conversation agent picker,
   * selectable only as another agent's `worker`. Defaults false, so every user agent
   * and every standalone plugin agent stays directly selectable.
   */
  workerOnly: z.boolean().default(false),
  createdAt: Iso8601Schema,
  updatedAt: Iso8601Schema,
});
export type AgentDto = z.infer<typeof AgentSchema>;

export type Agent = Omit<
  z.infer<typeof AgentSchema>,
  "id" | "createdAt" | "updatedAt"
> & {
  id: AgentId;
  createdAt: Iso8601;
  updatedAt: Iso8601;
};

export const AgentListResponseSchema = z
  .object({
    items: z.array(AgentSchema),
  })
  .strict();
export type AgentListResponse = z.infer<typeof AgentListResponseSchema>;

export const AgentCoreFileSchema = z
  .object({
    name: z.string().min(1),
    path: z.string().min(1),
    missing: z.boolean(),
    size: z.number().int().nonnegative().optional(),
    updatedAtMs: z.number().int().nonnegative().optional(),
    content: z.string().optional(),
  })
  .strict();
export type AgentCoreFile = z.infer<typeof AgentCoreFileSchema>;

export const AgentCoreFilesResponseSchema = z
  .object({
    agentId: z.string().min(1),
    rootPath: z.string().min(1),
    corePath: z.string().min(1),
    files: z.array(AgentCoreFileSchema),
  })
  .strict();
export type AgentCoreFilesResponse = z.infer<typeof AgentCoreFilesResponseSchema>;

export const AgentCoreFileResponseSchema = z
  .object({
    agentId: z.string().min(1),
    rootPath: z.string().min(1),
    corePath: z.string().min(1),
    file: AgentCoreFileSchema,
  })
  .strict();
export type AgentCoreFileResponse = z.infer<typeof AgentCoreFileResponseSchema>;

export const PutAgentCoreFileRequestSchema = z
  .object({
    content: z.string(),
  })
  .strict();
export type PutAgentCoreFileRequest = z.infer<typeof PutAgentCoreFileRequestSchema>;

export const SaveAgentRequestSchema = z
  .object({
    id: SlugSchema,
    name: z.string().min(1),
    description: z.string().default(""),
    model: z.string().min(1),
    reasoning: ReasoningLevelSchema,
    tools: z.array(AgentToolNameSchema).default([]),
    toolPreset: AgentToolPresetSchema.optional(),
    toolInclude: z.array(AgentToolNameSchema).optional(),
    toolExclude: z.array(AgentToolNameSchema).optional(),
    skills: z.array(AgentSkillBindingSchema).optional(),
    plugins: z.array(z.string().min(1)).nullable().optional(),
    workers: z.array(SlugSchema).default([]),
    workspace: SaveWorkspaceRequestSchema.optional(),
    instructions: z.string().min(1),
    avatar: z.string().optional(),
    tone: AgentToneSchema.optional(),
    // .strict() rejects unknown keys, so thinking must be declared explicitly.
    // ON → "xhigh"; OFF → key omitted (preserves model default, never sends false).
    thinking: ThinkingLevelSchema.optional(),
    author: z.string().trim().min(1).max(120).optional(),
    version: z.string().trim().min(1).max(40).optional(),
    source: AgentCreateSourceSchema.optional(),
  })
  .strict();

export type SaveAgentRequest = z.infer<typeof SaveAgentRequestSchema>;

