import { describe, expect, test } from "bun:test";
import {
  ApprovalDecisionSchema,
  ToolAvailabilitySchema,
  ToolCatalogItemSchema,
  ToolCatalogResponseSchema,
  ToolVisibilitySchema,
  ToolSchema,
  WorkspaceFileRefSchema,
  type Tool,
} from "./tool";

describe("Tool", () => {
  const catalogDiscoveryFields = {
    inputSchema: { type: "object", properties: {}, required: [], additionalProperties: false },
    availability: "available",
    availabilityReason: null,
    visibility: "direct",
    searchText: "read files",
    intents: [],
    preferOver: [],
    grounding: null,
  } as const;

  test("ToolSchema parses sample", () => {
    const t: Tool = {
      name: "shell.exec" as Tool["name"],
      description: "run a command",
      inputSchema: { type: "object" },
      requiresApproval: true,
      idempotent: false,
    };
    expect(ToolSchema.parse(t)).toMatchObject({
      name: "shell.exec",
      idempotent: false,
    });
  });

  test("ToolSchema requires an explicit idempotent marker", () => {
    expect(() =>
      ToolSchema.parse({
        name: "read",
        description: "read a file",
        inputSchema: { type: "object" },
        requiresApproval: false,
      }),
    ).toThrow();
  });

  test("ApprovalDecision is allow|deny", () => {
    expect(ApprovalDecisionSchema.parse("allow")).toBe("allow");
    expect(ApprovalDecisionSchema.parse("deny")).toBe("deny");
    expect(() => ApprovalDecisionSchema.parse("maybe")).toThrow();
  });

  test("ToolCatalogResponse parses grouped tool metadata", () => {
    const item = ToolCatalogItemSchema.parse({
      id: "read",
      label: "Read",
      description: "Read files.",
      source: "core",
      category: "fs",
      risk: "safe",
      idempotent: true,
      sdkName: "read",
      ...catalogDiscoveryFields,
    });

    expect(ToolCatalogResponseSchema.parse({
      groups: [{ id: "fs", label: "Files", items: [item] }],
      presets: [{ id: "minimal", label: "Minimal", tools: ["read"] }],
    }).groups[0]?.items[0]?.id).toBe("read");
  });

  test("ToolCatalogResponse accepts configured tool ids and rejects extra fields", () => {
    expect(ToolCatalogItemSchema.parse({
      id: "unknown",
      label: "Unknown",
      description: "",
      source: "core",
      category: "fs",
      risk: "safe",
      idempotent: true,
      sdkName: "unknown",
      ...catalogDiscoveryFields,
    }).id).toBe("unknown");
    expect(() => ToolCatalogResponseSchema.parse({ groups: [], presets: [], extra: true })).toThrow();
  });

  test("ToolCatalogItem requires canonical discovery metadata", () => {
    const item = ToolCatalogItemSchema.parse({
      id: "glob",
      label: "Glob",
      description: "Find files by glob pattern.",
      source: "core",
      category: "fs",
      risk: "safe",
      idempotent: true,
      sdkName: "glob",
      inputSchema: { type: "object", properties: {}, required: [], additionalProperties: false },
      availability: "available",
      availabilityReason: null,
      visibility: "direct",
      searchText: "glob workspace filename path listing",
      intents: ["workspace-file-search"],
      preferOver: ["grep"],
      grounding: "workspace",
      skillName: "workspace",
      declaredTools: ["glob"],
      impliedTools: ["read"],
      loadRequired: false,
      skillInstalled: true,
      skillEnabledForAgent: true,
    });

    expect(item.availability).toBe("available");
    expect(item.visibility).toBe("direct");
    expect(item.declaredTools).toEqual(["glob"]);
    expect(item.skillInstalled).toBe(true);
    expect(item.skillEnabledForAgent).toBe(true);
  });

  test("ToolCatalogItem models installed skill that is disabled for an agent", () => {
    const item = ToolCatalogItemSchema.parse({
      id: "skill:imagegen",
      label: "imagegen",
      description: "Generate or edit raster images.",
      source: "skill",
      category: "runtime",
      risk: "safe",
      idempotent: true,
      sdkName: "skill_imagegen",
      inputSchema: { type: "object" },
      availability: "disabled",
      availabilityReason: "skill_not_enabled_for_agent",
      visibility: "searchable",
      searchText: "image generation raster create edit",
      intents: ["image-generation"],
      preferOver: [],
      grounding: null,
      skillName: "imagegen",
      loadRequired: false,
      skillInstalled: true,
      skillEnabledForAgent: false,
    });

    expect(item.source).toBe("skill");
    expect(item.skillInstalled).toBe(true);
    expect(item.skillEnabledForAgent).toBe(false);
    expect(item.availabilityReason).toBe("skill_not_enabled_for_agent");
  });

  test("ToolCatalogItem rejects unknown discovery metadata fields", () => {
    expect(() =>
      ToolCatalogItemSchema.parse({
        id: "glob",
        label: "Glob",
        description: "Find files by glob pattern.",
        source: "core",
        category: "fs",
        risk: "safe",
        idempotent: true,
        sdkName: "glob",
        inputSchema: { type: "object" },
        availability: "available",
        availabilityReason: null,
        visibility: "direct",
        searchText: "glob workspace filename path listing",
        intents: [],
        preferOver: [],
        grounding: null,
        unexpected: true,
      }),
    ).toThrow();
  });

  test("Tool discovery enums include unavailable and deferred states", () => {
    expect(["available", "disabled", "missing", "installable", "load_required"].map((value) =>
      ToolAvailabilitySchema.parse(value),
    )).toEqual(["available", "disabled", "missing", "installable", "load_required"]);
    expect(["direct", "searchable", "hidden", "installable"].map((value) =>
      ToolVisibilitySchema.parse(value),
    )).toEqual(["direct", "searchable", "hidden", "installable"]);
  });

  test("WorkspaceFileRefSchema parses workspace-relative file refs", () => {
    expect(WorkspaceFileRefSchema.parse({
      kind: "workspace_file",
      path: "主图_1.jpg",
    })).toEqual({ kind: "workspace_file", path: "主图_1.jpg" });
    expect(() => WorkspaceFileRefSchema.parse({
      kind: "workspace_file",
      path: "",
    })).toThrow();
    expect(() => WorkspaceFileRefSchema.parse({
      kind: "workspace_file",
      path: "a.txt",
      absolutePath: "/tmp/a.txt",
    })).toThrow();
  });
});
