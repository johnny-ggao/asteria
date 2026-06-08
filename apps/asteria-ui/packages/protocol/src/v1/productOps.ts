import { z } from "zod";
import { AgentToolNameSchema } from "./agent";
import { ToolCategorySchema, ToolRiskSchema } from "./tool";

const NonEmptyStringSchema = z.string().min(1);

export const BrowserCapabilityStatusSchema = z.enum(["partial", "unavailable"]);
export type BrowserCapabilityStatus = z.infer<typeof BrowserCapabilityStatusSchema>;

export const BrowserCapabilityToolSchema = z
  .object({
    id: AgentToolNameSchema,
    label: NonEmptyStringSchema,
    description: z.string(),
    risk: ToolRiskSchema,
    idempotent: z.boolean(),
    sdkName: NonEmptyStringSchema,
  })
  .strict();
export type BrowserCapabilityTool = z.infer<typeof BrowserCapabilityToolSchema>;

export const BrowserCapabilitiesSchema = z
  .object({
    status: BrowserCapabilityStatusSchema,
    supportedTools: z.array(BrowserCapabilityToolSchema),
    plannedCapabilities: z.array(NonEmptyStringSchema),
  })
  .strict();
export type BrowserCapabilities = z.infer<typeof BrowserCapabilitiesSchema>;

export const McpServerManifestToolSchema = z
  .object({
    name: NonEmptyStringSchema,
    id: AgentToolNameSchema,
    label: NonEmptyStringSchema,
    description: z.string(),
    category: ToolCategorySchema,
    risk: ToolRiskSchema,
    idempotent: z.boolean(),
  })
  .strict();
export type McpServerManifestTool = z.infer<typeof McpServerManifestToolSchema>;

export const McpServerManifestSchema = z
  .object({
    name: NonEmptyStringSchema,
    protocol: z.literal("mcp"),
    status: z.literal("planned"),
    transport: z.literal("stdio"),
    tools: z.array(McpServerManifestToolSchema),
  })
  .strict();
export type McpServerManifest = z.infer<typeof McpServerManifestSchema>;

export const ExecutableStatusSchema = z
  .object({
    available: z.boolean(),
    path: z.string().nullable(),
  })
  .strict();
export type ExecutableStatus = z.infer<typeof ExecutableStatusSchema>;

export const RuntimeDiagnosticsSchema = z
  .object({
    runtime: z
      .object({
        bun: z.string().nullable(),
        node: NonEmptyStringSchema,
        platform: NonEmptyStringSchema,
        arch: NonEmptyStringSchema,
      })
      .strict(),
    executables: z
      .object({
        bun: ExecutableStatusSchema,
        node: ExecutableStatusSchema,
        git: ExecutableStatusSchema,
        python3: ExecutableStatusSchema,
        python: ExecutableStatusSchema,
      })
      .strict(),
  })
  .strict();
export type RuntimeDiagnostics = z.infer<typeof RuntimeDiagnosticsSchema>;
