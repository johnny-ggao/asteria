import { describe, expect, test } from "bun:test";
import {
  PluginDetailSchema,
  PluginListResponseSchema,
  PluginSchema,
  PluginSourceSchema,
} from "./plugin";

const VALID_PLUGIN = {
  id: "demo",
  name: "Demo Plugin",
  version: "1.0.0",
  description: "A demo plugin",
  author: "me",
  icon: null,
  category: "",
  tags: ["x"],
  source: "user" as const,
  enabled: true,
  error: null,
  contributions: { skills: true, mcp: false, prompt: false },
};

describe("PluginSchema", () => {
  test("accepts a valid plugin", () => {
    expect(PluginSchema.parse(VALID_PLUGIN)).toEqual(VALID_PLUGIN);
  });

  test("rejects unknown keys (strict)", () => {
    expect(() => PluginSchema.parse({ ...VALID_PLUGIN, extra: 1 })).toThrow();
  });

  test("requires non-empty id and name", () => {
    expect(() => PluginSchema.parse({ ...VALID_PLUGIN, id: "" })).toThrow();
    expect(() => PluginSchema.parse({ ...VALID_PLUGIN, name: "" })).toThrow();
  });

  test("error is nullable (carries fail-soft reason)", () => {
    const parsed = PluginSchema.parse({
      ...VALID_PLUGIN,
      error: "manifest invalid",
    });
    expect(parsed.error).toBe("manifest invalid");
  });

  test("source enum is exactly bundled|user", () => {
    expect(PluginSourceSchema.options).toEqual(["bundled", "user"]);
  });
});

describe("PluginListResponseSchema", () => {
  test("wraps items", () => {
    const parsed = PluginListResponseSchema.parse({ items: [VALID_PLUGIN] });
    expect(parsed.items).toHaveLength(1);
  });

  test("strict rejects extra top-level keys", () => {
    expect(() =>
      PluginListResponseSchema.parse({ items: [], total: 0 }),
    ).toThrow();
  });
});

describe("PluginDetailSchema", () => {
  const VALID_DETAIL = {
    ...VALID_PLUGIN,
    permissions: { promptInjection: false, network: false, filesystem: false },
    contributionDetail: {
      skills: ["hello"],
      mcpServers: ["echo"],
      agents: [],
      prompt: false,
    },
  };

  test("accepts a valid detail (base fields + permissions + contributionDetail)", () => {
    expect(PluginDetailSchema.parse(VALID_DETAIL)).toEqual(VALID_DETAIL);
  });

  test("agents is present as an array (stage-2 placeholder)", () => {
    expect(PluginDetailSchema.parse(VALID_DETAIL).contributionDetail.agents).toEqual(
      [],
    );
  });

  test("strict rejects unknown keys", () => {
    expect(() => PluginDetailSchema.parse({ ...VALID_DETAIL, extra: 1 })).toThrow();
  });

  test("requires permissions and contributionDetail", () => {
    expect(() => PluginDetailSchema.parse(VALID_PLUGIN)).toThrow();
  });
});
