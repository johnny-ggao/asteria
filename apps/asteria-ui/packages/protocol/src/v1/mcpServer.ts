import { z } from "zod";
import { Iso8601Schema } from "./index";

const NonEmptyStringSchema = z.string().trim().min(1);
const StringRecordSchema = z.record(z.string(), z.string());

export const McpTransportSchema = z.enum(["stdio", "streamable_http"]);
export type McpTransport = z.infer<typeof McpTransportSchema>;

export const McpTrustSchema = z.enum(["trusted", "ask", "disabled"]);
export type McpTrust = z.infer<typeof McpTrustSchema>;

export const McpRuntimeStatusSchema = z
  .object({
    status: z.enum(["connected", "disconnected", "failed"]),
    lastError: z.string().nullable(),
    toolCount: z.number().int().nonnegative(),
    updatedAt: Iso8601Schema.nullable(),
  })
  .strict();
export type McpRuntimeStatus = z.infer<typeof McpRuntimeStatusSchema>;

export const McpServerSchema = z
  .object({
    id: NonEmptyStringSchema,
    profileId: NonEmptyStringSchema,
    name: NonEmptyStringSchema,
    transport: McpTransportSchema,
    // stdio fields (empty string / [] / null / {} when transport === "streamable_http")
    command: z.string(),
    args: z.array(z.string()),
    cwd: z.string().nullable(),
    env: StringRecordSchema,
    // streamable_http fields (null / {} when transport === "stdio")
    url: z.string().url().nullable(),
    bearerTokenEnvVar: z.string().nullable(),
    httpHeaders: StringRecordSchema,
    envHttpHeaders: StringRecordSchema,
    // shared optional knobs
    startupTimeoutMs: z.number().int().positive().nullable(),
    toolTimeoutMs: z.number().int().positive().nullable(),
    required: z.boolean(),
    trust: McpTrustSchema,
    enabled: z.boolean(),
    enabledTools: z.array(z.string()).nullable(),
    disabledTools: z.array(z.string()),
    createdAt: Iso8601Schema,
    updatedAt: Iso8601Schema,
    runtime: McpRuntimeStatusSchema,
  })
  .strict();
export type McpServer = z.infer<typeof McpServerSchema>;

// Base schema shared by SaveMcpServerRequestSchema before refinement
const SaveBaseSchema = z
  .object({
    id: NonEmptyStringSchema,
    name: NonEmptyStringSchema,
    transport: McpTransportSchema,
    // stdio (optional at request level — store fills defaults)
    command: z.string().optional(),
    args: z.array(z.string()).optional(),
    cwd: z.string().nullable().optional(),
    env: StringRecordSchema.optional(),
    // streamable_http
    url: z.string().url().optional(),
    bearerTokenEnvVar: z.string().min(1).optional(),
    httpHeaders: StringRecordSchema.optional(),
    envHttpHeaders: StringRecordSchema.optional(),
    // shared
    startupTimeoutMs: z.number().int().positive().optional(),
    toolTimeoutMs: z.number().int().positive().optional(),
    required: z.boolean().optional(),
    trust: McpTrustSchema.optional(),
    enabled: z.boolean().optional(),
    enabledTools: z.array(z.string()).nullable().optional(),
    disabledTools: z.array(z.string()).optional(),
  })
  .strict();

const STDIO_ONLY_KEYS = ["command", "args", "cwd", "env"] as const;
const HTTP_ONLY_KEYS = ["url", "bearerTokenEnvVar", "httpHeaders", "envHttpHeaders"] as const;

function refineTransportMutex(
  data: z.infer<typeof SaveBaseSchema>,
  ctx: z.RefinementCtx,
): void {
  if (data.transport === "stdio") {
    for (const key of HTTP_ONLY_KEYS) {
      if (data[key] !== undefined) {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: `${key} is only allowed when transport is streamable_http`,
        });
      }
    }
  } else {
    // streamable_http
    if (!data.url) {
      ctx.addIssue({
        code: "custom",
        path: ["url"],
        message: "url is required when transport is streamable_http",
      });
    }
    for (const key of STDIO_ONLY_KEYS) {
      if (data[key] !== undefined) {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: `${key} is only allowed when transport is stdio`,
        });
      }
    }
  }
}

export const SaveMcpServerRequestSchema = SaveBaseSchema.superRefine(refineTransportMutex);
export type SaveMcpServerRequest = z.infer<typeof SaveMcpServerRequestSchema>;

// Update preserves the existing transport; we don't accept `transport` in the patch.
// HTTP/stdio fields are individually optional — the store applies the same mutex
// against the server's current transport row.
export const UpdateMcpServerRequestSchema = z
  .object({
    name: NonEmptyStringSchema.optional(),
    command: z.string().optional(),
    args: z.array(z.string()).optional(),
    cwd: z.string().nullable().optional(),
    env: StringRecordSchema.optional(),
    url: z.string().url().optional(),
    bearerTokenEnvVar: z.string().min(1).nullable().optional(),
    httpHeaders: StringRecordSchema.optional(),
    envHttpHeaders: StringRecordSchema.optional(),
    startupTimeoutMs: z.number().int().positive().nullable().optional(),
    toolTimeoutMs: z.number().int().positive().nullable().optional(),
    required: z.boolean().optional(),
    trust: McpTrustSchema.optional(),
    enabled: z.boolean().optional(),
    enabledTools: z.array(z.string()).nullable().optional(),
    disabledTools: z.array(z.string()).optional(),
  })
  .strict();
export type UpdateMcpServerRequest = z.infer<typeof UpdateMcpServerRequestSchema>;

export const McpServerListResponseSchema = z
  .object({ items: z.array(McpServerSchema) })
  .strict();
export type McpServerListResponse = z.infer<typeof McpServerListResponseSchema>;

export const McpServerToolSchema = z
  .object({
    name: NonEmptyStringSchema,
    description: z.string().optional(),
    enabled: z.boolean().optional(),
  })
  .strict();
export type McpServerTool = z.infer<typeof McpServerToolSchema>;

export const McpServerToolsResponseSchema = z
  .object({ items: z.array(McpServerToolSchema) })
  .strict();
export type McpServerToolsResponse = z.infer<typeof McpServerToolsResponseSchema>;

// ---------------------------------------------------------------------------
// PR-5b: MCP resource shapes (SDK 0.11.4 MCPResource / MCPResourceTemplate /
// MCPResourceContent). These schemas validate data coming FROM a third-party
// MCP server, so response shapes use .strict() only on known SDK fields —
// `annotations` is typed as Record<string, unknown> (passthrough bucket) and
// extra SDK-level extension keys would require .passthrough(); we keep .strict()
// and accept that unknown extensions will be stripped at parse time, which is
// safe for our read-only display path.
// ---------------------------------------------------------------------------

export const McpResourceSchema = z
  .object({
    uri: z.string().min(1),
    name: z.string().optional(),
    title: z.string().optional(),
    description: z.string().optional(),
    mimeType: z.string().optional(),
    size: z.number().int().nonnegative().optional(),
    annotations: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();
export type McpResource = z.infer<typeof McpResourceSchema>;

export const McpResourceTemplateSchema = z
  .object({
    uriTemplate: z.string().min(1),
    name: z.string().optional(),
    title: z.string().optional(),
    description: z.string().optional(),
    mimeType: z.string().optional(),
    annotations: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();
export type McpResourceTemplate = z.infer<typeof McpResourceTemplateSchema>;

const McpTextResourceContentSchema = z
  .object({
    uri: z.string().min(1),
    mimeType: z.string().optional(),
    text: z.string(),
  })
  .strict();

const McpBlobResourceContentSchema = z
  .object({
    uri: z.string().min(1),
    mimeType: z.string().optional(),
    blob: z.string(),
  })
  .strict();

export const McpResourceContentSchema = z.union([
  McpTextResourceContentSchema,
  McpBlobResourceContentSchema,
]);
export type McpResourceContent = z.infer<typeof McpResourceContentSchema>;

// ---------------------------------------------------------------------------
// PR-5b: MCP resources REST endpoint request / response wrappers
//
// GET  /v1/mcp/servers/:id/resources?cursor=<string>
// GET  /v1/mcp/servers/:id/resource-templates?cursor=<string>
// POST /v1/mcp/servers/:id/resources/read
// ---------------------------------------------------------------------------

export const ListResourcesRequestSchema = z
  .object({
    id: z.string().min(1),
    cursor: z.string().optional(),
  })
  .strict();
export type ListResourcesRequest = z.infer<typeof ListResourcesRequestSchema>;

export const ListResourcesResponseSchema = z
  .object({
    resources: z.array(McpResourceSchema),
    nextCursor: z.string().nullable(),
    truncated: z.boolean().optional(),
  })
  .strict();
export type ListResourcesResponse = z.infer<typeof ListResourcesResponseSchema>;

export const ListResourceTemplatesRequestSchema = z
  .object({
    id: z.string().min(1),
    cursor: z.string().optional(),
  })
  .strict();
export type ListResourceTemplatesRequest = z.infer<typeof ListResourceTemplatesRequestSchema>;

export const ListResourceTemplatesResponseSchema = z
  .object({
    resourceTemplates: z.array(McpResourceTemplateSchema),
    nextCursor: z.string().nullable(),
    truncated: z.boolean().optional(),
  })
  .strict();
export type ListResourceTemplatesResponse = z.infer<typeof ListResourceTemplatesResponseSchema>;

// Request body uri: min 1, max 4096, no null bytes
const ResourceUriSchema = z
  .string()
  .min(1)
  .max(4096)
  .refine((s) => !s.includes("\x00"), { message: "uri must not contain null bytes" });

export const ReadResourceRequestSchema = z
  .object({
    id: z.string().min(1),
    uri: ResourceUriSchema,
  })
  .strict();
export type ReadResourceRequest = z.infer<typeof ReadResourceRequestSchema>;

export const ReadResourceResponseSchema = z
  .object({
    contents: z.array(McpResourceContentSchema),
    truncated: z.boolean().optional(),
    reason: z.enum(["size_limit_exceeded"]).optional(),
  })
  .strict();
export type ReadResourceResponse = z.infer<typeof ReadResourceResponseSchema>;

