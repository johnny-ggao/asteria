import { describe, expect, test } from "bun:test";
import {
  ImportSkillCatalogRequestSchema,
  SaveSkillCatalogRequestSchema,
  SkillCatalogEntrySchema,
  SkillCatalogResponseSchema,
  SkillCatalogSourceSchema,
  SkillDispatchRequestSchema,
  SkillDispatchResponseSchema,
  SkillHookSpecSchema,
  SkillListItemSchema,
  SkillListResponseSchema,
  SkillSettingsSchema,
  SkillSourceSchema,
} from "./skill";

describe("Skill protocol schemas", () => {
  test("parses skill list items from every supported source", () => {
    expect(SkillSourceSchema.options).toEqual([
      "builtin",
      "profile",
      "workspace",
      "agent-core",
      "plugin",
    ]);

    const item = SkillListItemSchema.parse({
      name: "csv-insights",
      description: "Summarize CSV reports.",
      filePath: "/tmp/skills/csv/SKILL.md",
      baseDir: "/tmp/skills/csv",
      source: "agent-core",
      modelInvocationEnabled: true,
      userInvocable: false,
    });

    expect(SkillListResponseSchema.parse({ items: [item] }).items[0]?.source).toBe("agent-core");
  });

  test("rejects unknown source values and extra fields", () => {
    expect(() => SkillListItemSchema.parse({
      name: "bad",
      description: "",
      filePath: "/tmp/SKILL.md",
      baseDir: "/tmp",
      source: "remote",
      modelInvocationEnabled: true,
      userInvocable: true,
    })).toThrow();

    expect(() => SkillListResponseSchema.parse({ items: [], total: 0 })).toThrow();
  });
});

describe("Skill catalog protocol schemas", () => {
  test("parses catalog entries and import requests", () => {
    expect(SkillCatalogSourceSchema.options).toEqual(["local", "remote", "manual", "preinstalled"]);

    const entry = SkillCatalogEntrySchema.parse({
      name: "csv-insights",
      description: "Analyze CSV files",
      version: "1.2.3",
      source: "local",
      packagePath: "/tmp/csv-insights",
      homepage: "https://example.test/csv",
      installed: false,
      installedVersion: null,
      installedAt: null,
      needsUpdate: false,
      lifecycleStatus: "not_installed",
      lastError: null,
      createdAt: "2026-05-07T10:00:00.000Z",
      updatedAt: "2026-05-07T10:00:00.000Z",
    });

    expect(SkillCatalogResponseSchema.parse({ items: [entry] }).items).toHaveLength(1);
    expect(ImportSkillCatalogRequestSchema.parse({
      packagePath: " /tmp/csv-insights ",
      source: "manual",
    })).toMatchObject({
      packagePath: "/tmp/csv-insights",
      source: "manual",
    });
  });

  test("parses save requests and rejects extra fields", () => {
    expect(SaveSkillCatalogRequestSchema.parse({
      name: "writer",
      description: "Draft copy",
      version: "1.0.0",
      source: "remote",
    })).toMatchObject({
      name: "writer",
      source: "remote",
    });

    expect(() => ImportSkillCatalogRequestSchema.parse({
      packagePath: "/tmp/csv-insights",
      source: "github",
    })).toThrow();
    expect(() => SkillCatalogResponseSchema.parse({ items: [], total: 0 })).toThrow();
  });
});

describe("SkillListItemSchema extended fields", () => {
  const base = {
    name: "demo",
    description: "demo skill",
    filePath: "/a/b/SKILL.md",
    baseDir: "/a/b",
    source: "profile",
    modelInvocationEnabled: true,
    userInvocable: true,
  };

  test("accepts minimal payload with new fields omitted", () => {
    expect(SkillListItemSchema.parse(base)).toMatchObject({ name: "demo" });
  });

  test("accepts whenToUse / version / allowedTools / argumentHint / hooks / context / assetDirs / shadow diagnostics / unsupportedFields / parseError", () => {
    const full = {
      ...base,
      whenToUse: "when the user asks for a TODO",
      version: "1.2.3",
      allowedTools: ["Read"],
      argumentHint: "<file>",
      argumentsSchema: { type: "object" },
      hooks: [{ event: "PreToolUse", matcher: "Bash", command: "hooks/x.sh" }],
      context: "fork" as const,
      assetDirs: { scripts: true, references: false, assets: true },
      shadowedBy: { name: "demo", source: "agent-core" as const },
      shadowedSkills: [
        { name: "demo", source: "workspace" as const },
        { name: "demo", source: "profile" as const },
      ],
      unsupportedFields: ["shell", "paths"],
      parseError: null,
    };
    expect(SkillListItemSchema.parse(full)).toMatchObject({ whenToUse: "when the user asks for a TODO" });
  });

  test("rejects context with non-fork value", () => {
    expect(() =>
      SkillListItemSchema.parse({ ...base, context: "main" as unknown }),
    ).toThrow();
  });

  test("still strict: unknown keys rejected", () => {
    expect(() =>
      SkillListItemSchema.parse({ ...base, bogus: true } as unknown),
    ).toThrow();
  });
});

describe("SkillHookSpecSchema", () => {
  test("requires event + command, optional matcher", () => {
    expect(SkillHookSpecSchema.parse({ event: "PreToolUse", command: "x.sh" })).toMatchObject({ event: "PreToolUse" });
    expect(() => SkillHookSpecSchema.parse({ command: "x.sh" })).toThrow();
    expect(SkillHookSpecSchema.parse({ event: "PreToolUse", matcher: "Bash", command: "x.sh" })).toHaveProperty("matcher", "Bash");
  });
});

describe("SkillCatalogEntrySchema marketplace fields", () => {
  const minimal = {
    name: "ax",
    description: "d",
    version: "1.0",
    source: "manual" as const,
    installed: false,
    installedVersion: null,
    installedAt: null,
    needsUpdate: false,
    lifecycleStatus: "not_installed" as const,
    lastError: null,
    createdAt: "2026-05-13T00:00:00.000Z",
    updatedAt: "2026-05-13T00:00:00.000Z",
  };

  test("accepts tags / category / author / iconHint / riskLevel / longDescription / preview", () => {
    const parsed = SkillCatalogEntrySchema.parse({
      ...minimal,
      tags: ["coding"],
      category: "productivity",
      author: "vulture",
      iconHint: "wand",
      riskLevel: "low" as const,
      longDescription: "x".repeat(200),
      preview: "first 5 lines\n…",
    });
    expect(parsed.tags).toEqual(["coding"]);
    expect(parsed.riskLevel).toBe("low");
  });

  test("rejects invalid riskLevel", () => {
    expect(() =>
      SkillCatalogEntrySchema.parse({ ...minimal, riskLevel: "extreme" as unknown }),
    ).toThrow();
  });
});

describe("SkillDispatchRequestSchema", () => {
  test("requires conversationId / agentId / skill; trigger optional", () => {
    expect(
      SkillDispatchRequestSchema.parse({
        conversationId: "c-1",
        agentId: "a-1",
        skill: "demo",
      }),
    ).toMatchObject({ skill: "demo" });
    expect(() =>
      SkillDispatchRequestSchema.parse({ conversationId: "c-1", agentId: "a-1" }),
    ).toThrow();
  });

  test("trigger enum", () => {
    expect(SkillDispatchRequestSchema.parse({
      conversationId: "c", agentId: "a", skill: "s", trigger: "slash-command",
    }).trigger).toBe("slash-command");
    expect(() => SkillDispatchRequestSchema.parse({
      conversationId: "c", agentId: "a", skill: "s", trigger: "made-up" as unknown,
    })).toThrow();
  });
});

describe("SkillDispatchResponseSchema", () => {
  test("requires runId + conversationId", () => {
    expect(SkillDispatchResponseSchema.parse({ runId: "r", conversationId: "c" })).toMatchObject({ runId: "r" });
  });
});

describe("SkillSettingsSchema", () => {
  test("has defaults", () => {
    const parsed = SkillSettingsSchema.parse({});
    expect(parsed.promptBudgetPercent).toBe(1);
    expect(parsed.seedPreinstalled).toBe(true);
  });

  test("rejects out-of-range promptBudgetPercent", () => {
    expect(() => SkillSettingsSchema.parse({ promptBudgetPercent: 0 })).toThrow();
    expect(() => SkillSettingsSchema.parse({ promptBudgetPercent: 50 })).toThrow();
  });
});
