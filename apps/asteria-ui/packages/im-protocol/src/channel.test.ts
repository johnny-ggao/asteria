import { describe, expect, test } from "bun:test";
import {
  ChannelIdSchema,
  ChannelStatusSchema,
  ChannelCapabilitiesSchema,
  type ChannelId,
} from "./channel";

describe("ChannelIdSchema", () => {
  test("accepts the three known ids", () => {
    for (const id of ["telegram", "feishu", "weixin"] as const) {
      expect(ChannelIdSchema.safeParse(id).success).toBe(true);
    }
  });

  test("rejects unknown ids", () => {
    expect(ChannelIdSchema.safeParse("slack").success).toBe(false);
  });
});

describe("ChannelStatusSchema", () => {
  test("idle has no extra fields", () => {
    expect(ChannelStatusSchema.safeParse({ phase: "idle" }).success).toBe(true);
  });

  test("active requires connectedAt", () => {
    expect(
      ChannelStatusSchema.safeParse({ phase: "active", connectedAt: 1 }).success,
    ).toBe(true);
    expect(ChannelStatusSchema.safeParse({ phase: "active" }).success).toBe(false);
  });

  test("error requires error string", () => {
    expect(
      ChannelStatusSchema.safeParse({ phase: "error", error: "boom" }).success,
    ).toBe(true);
  });

  test("needs-rebind requires reason string", () => {
    expect(
      ChannelStatusSchema.safeParse({ phase: "needs-rebind", reason: "401" }).success,
    ).toBe(true);
  });
});

describe("ChannelCapabilitiesSchema", () => {
  test("text is required true; defaults rest sensibly", () => {
    const parsed = ChannelCapabilitiesSchema.parse({
      text: true,
      media: { image: true, file: true, audio: false },
      groups: true,
      mentions: true,
      reply: true,
      streaming: true,
      typingIndicator: true,
    });
    expect(parsed.text).toBe(true);
    expect(parsed.cardMessages).toBeUndefined();
  });
});
