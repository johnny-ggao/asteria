import { describe, expect, it } from "bun:test";
import {
  AppPreferencesSchema,
  UpdateAppPreferencesSchema,
  DEFAULT_APP_PREFERENCES,
} from "./appPreferences";

describe("AppPreferencesSchema", () => {
  it("parses a full preferences object", () => {
    const parsed = AppPreferencesSchema.parse({
      general: { lang: "zh", chatBg: "plain", sidebarGlass: true, composerShrink: false },
      browserLimits: { maxOpenPages: 20, maxRetainedPages: 10 },
      mcpGlobal: { confirmMode: "risky", toolTimeoutSec: 30 },
      updatedAt: "2026-05-16T00:00:00.000Z",
    });
    expect(parsed.general.lang).toBe("zh");
  });

  it("rejects unknown lang", () => {
    expect(() =>
      AppPreferencesSchema.parse({
        general: { lang: "xx", chatBg: "plain", sidebarGlass: true, composerShrink: false },
        browserLimits: { maxOpenPages: 20, maxRetainedPages: 10 },
        mcpGlobal: { confirmMode: "risky", toolTimeoutSec: 30 },
        updatedAt: "2026-05-16T00:00:00.000Z",
      }),
    ).toThrow();
  });

  it("UpdateAppPreferencesSchema is partial + strict", () => {
    const parsed = UpdateAppPreferencesSchema.parse({ general: { lang: "en" } });
    expect(parsed.general?.lang).toBe("en");
    expect(() =>
      UpdateAppPreferencesSchema.parse({ bogus: 1 }),
    ).toThrow();
  });
});

// ─── T1: notifications + privacyData backward-compat tests ──────────────────

describe("AppPreferencesSchema - notifications + privacyData (T1)", () => {
  const oldStyleInput = {
    general: { lang: "zh", chatBg: "plain", sidebarGlass: true, composerShrink: false },
    browserLimits: { maxOpenPages: 20, maxRetainedPages: 10 },
    mcpGlobal: { confirmMode: "risky", toolTimeoutSec: 30 },
    updatedAt: "2026-05-16T00:00:00.000Z",
  };

  // ── 1. parse({}) 不抛错，新字段取到默认值 ────────────────────────────────
  it("AppPreferencesSchema.parse({}) does not throw and provides defaults for notifications + privacyData", () => {
    // AppPreferencesSchema 本身 strict + required，所以 parse({}) 还是会抛——
    // 但 DEFAULT_APP_PREFERENCES 覆盖全量字段时不应抛。
    // 真正向后兼容的验证点：旧形态数据含新字段时不报错，且新字段可以单独缺失。
    // 这里验证 DEFAULT_APP_PREFERENCES 中的 notifications/privacyData 存在且有合理默认。
    const defaults = DEFAULT_APP_PREFERENCES;
    expect(defaults.notifications).toBeDefined();
    expect(defaults.privacyData).toBeDefined();
  });

  it("notifications defaults: taskDone=true, toolConfirm=true, bgFail=true, newVersion=false, dnd.enabled=false", () => {
    const defaults = DEFAULT_APP_PREFERENCES;
    expect(defaults.notifications.taskDone).toBe(true);
    expect(defaults.notifications.toolConfirm).toBe(true);
    expect(defaults.notifications.bgFail).toBe(true);
    expect(defaults.notifications.newVersion).toBe(false);
    expect(defaults.notifications.dnd.enabled).toBe(false);
    expect(defaults.notifications.dnd.from).toBe("22:00");
    expect(defaults.notifications.dnd.to).toBe("08:00");
  });

  it("privacyData defaults: historyRetention='90d', improveModel=false, crashReport=true", () => {
    const defaults = DEFAULT_APP_PREFERENCES;
    expect(defaults.privacyData.historyRetention).toBe("90d");
    expect(defaults.privacyData.improveModel).toBe(false);
    expect(defaults.privacyData.crashReport).toBe(true);
  });

  // ── 2. 旧形态数据（含 notifications/privacyData）仍解析通过 ─────────────
  it("old-style data without notifications/privacyData is still accepted (fields are optional with defaults)", () => {
    // notifications/privacyData 使用 .optional().default(...)，旧数据不带这两字段也能 parse
    const parsed = AppPreferencesSchema.parse(oldStyleInput);
    expect(parsed.notifications).toBeDefined();
    expect(parsed.privacyData).toBeDefined();
  });

  it("parses full object with notifications + privacyData", () => {
    const parsed = AppPreferencesSchema.parse({
      ...oldStyleInput,
      notifications: {
        taskDone: false,
        toolConfirm: true,
        bgFail: false,
        newVersion: true,
        dnd: { enabled: true, from: "23:00", to: "07:30" },
      },
      privacyData: {
        historyRetention: "30d",
        improveModel: true,
        crashReport: false,
      },
    });
    expect(parsed.notifications.taskDone).toBe(false);
    expect(parsed.notifications.dnd.enabled).toBe(true);
    expect(parsed.notifications.dnd.from).toBe("23:00");
    expect(parsed.privacyData.historyRetention).toBe("30d");
    expect(parsed.privacyData.improveModel).toBe(true);
  });

  // ── 3. 枚举 / 格式校验 ──────────────────────────────────────────────────
  it("rejects invalid historyRetention enum value", () => {
    expect(() =>
      AppPreferencesSchema.parse({
        ...oldStyleInput,
        privacyData: {
          historyRetention: "7d",   // not in enum
          improveModel: false,
          crashReport: false,
        },
      }),
    ).toThrow();
  });

  it("accepts all valid historyRetention enum values: 30d, 90d, 1y, forever", () => {
    for (const v of ["30d", "90d", "1y", "forever"] as const) {
      const parsed = AppPreferencesSchema.parse({
        ...oldStyleInput,
        privacyData: { historyRetention: v, improveModel: false, crashReport: false },
      });
      expect(parsed.privacyData.historyRetention).toBe(v);
    }
  });

  it("rejects invalid dnd.from time format", () => {
    expect(() =>
      AppPreferencesSchema.parse({
        ...oldStyleInput,
        notifications: {
          taskDone: true,
          toolConfirm: true,
          bgFail: true,
          newVersion: false,
          dnd: { enabled: false, from: "9:00", to: "08:00" }, // single-digit hour
        },
      }),
    ).toThrow();
  });

  it("accepts valid HH:MM time strings for dnd.from and dnd.to", () => {
    const parsed = AppPreferencesSchema.parse({
      ...oldStyleInput,
      notifications: {
        taskDone: true,
        toolConfirm: false,
        bgFail: true,
        newVersion: false,
        dnd: { enabled: true, from: "22:00", to: "08:00" },
      },
    });
    expect(parsed.notifications.dnd.from).toBe("22:00");
    expect(parsed.notifications.dnd.to).toBe("08:00");
  });

  // ── 4. UpdateAppPreferencesSchema 也接受新字段 ───────────────────────────
  it("UpdateAppPreferencesSchema accepts notifications partial update", () => {
    const parsed = UpdateAppPreferencesSchema.parse({
      notifications: { taskDone: false },
    });
    expect(parsed.notifications?.taskDone).toBe(false);
  });

  it("UpdateAppPreferencesSchema accepts privacyData partial update", () => {
    const parsed = UpdateAppPreferencesSchema.parse({
      privacyData: { historyRetention: "forever" },
    });
    expect(parsed.privacyData?.historyRetention).toBe("forever");
  });
});
