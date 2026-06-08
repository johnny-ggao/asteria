import { describe, expect, test } from "bun:test";
import {
  EnableHookRequestSchema,
  EnableHookResponseSchema,
  HookCheckResponseSchema,
  HookConfigResponseSchema,
  HookEventNameSchema,
  HookInfoSchema,
  HookListResponseSchema,
  HookReloadResponseSchema,
  HookSourceSchema,
} from "./hook";

describe("Hook protocol schemas", () => {
  test("parses hook list, info, and check responses", () => {
    expect(HookSourceSchema.options).toEqual(["bundled", "managed", "workspace", "package"]);
    expect(HookEventNameSchema.options).toEqual([
      "SessionStart",
      "UserPromptSubmit",
      "PreToolUse",
      "PermissionRequest",
      "PostToolUse",
      "PreCompact",
      "PostCompact",
      "Stop",
    ]);

    const item = {
      name: "logger",
      description: "Logs",
      source: "managed",
      events: ["PostToolUse"],
      enabled: true,
      eligible: true,
      reasons: [],
    };

    expect(HookListResponseSchema.parse({ items: [item] }).items[0]?.name).toBe("logger");
    expect(HookCheckResponseSchema.parse({
      enabled: true,
      discovered: 1,
      active: 1,
      ineligible: 0,
      loadFailed: 0,
      items: [item],
    }).active).toBe(1);

    expect(HookInfoSchema.parse({
      ...item,
      baseDir: "/tmp/hooks/logger",
      handlerPath: "/tmp/hooks/logger/handler.mjs",
      conflicts: [{
        name: "logger",
        selected: { source: "managed", baseDir: "/tmp/hooks/logger" },
        ignored: { source: "workspace", baseDir: "/workspace/.vulture/hooks/logger" },
      }],
    }).conflicts[0]?.ignored.source).toBe("workspace");
  });

  test("parses hook mutation responses and config patches", () => {
    expect(EnableHookRequestSchema.parse({
      source: "managed",
      timeoutMs: 1000,
      priority: 10,
      failurePolicy: "fail-open",
      env: { TOKEN: "secret" },
    }).source).toBe("managed");

    expect(EnableHookResponseSchema.parse({ ok: true, hook: null }).ok).toBe(true);
    expect(HookReloadResponseSchema.parse({ loaded: 1, skipped: 0, failed: 0 }).loaded).toBe(1);
    expect(HookConfigResponseSchema.parse({
      config: {
        internal: {
          enabled: true,
          entries: {
            logger: {
              enabled: true,
              source: "managed",
              timeoutMs: 1000,
              failurePolicy: "fail-open",
              priority: 1,
            },
          },
          load: { managedDir: "/tmp/hooks", workspaceDirName: ".vulture/hooks", extraDirs: [] },
        },
      },
    }).config.internal.enabled).toBe(true);
  });

  test("rejects invalid hook sources, events, counts, and extra fields", () => {
    expect(() => EnableHookRequestSchema.parse({ source: "remote" })).toThrow();
    expect(() => HookListResponseSchema.parse({
      items: [{
        name: "logger",
        description: "Logs",
        source: "managed",
        events: ["tool.beforeCall"],
        enabled: true,
        eligible: true,
        reasons: [],
      }],
    })).toThrow();
    expect(() => HookReloadResponseSchema.parse({ loaded: -1, skipped: 0, failed: 0 })).toThrow();
    expect(() => HookConfigResponseSchema.parse({ config: { internal: { enabled: true, entries: {}, load: {} } }, env: {} })).toThrow();
  });
});
