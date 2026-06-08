import { describe, expect, test } from "bun:test";
import {
  ImPairingsResponseSchema,
  ImSendTestRequestSchema,
  ImSendTestResponseSchema,
  ImStatusResponseSchema,
} from "./im";

describe("IM protocol schemas", () => {
  test("parses channel status responses and pairings", () => {
    const status = ImStatusResponseSchema.parse({
      channels: {
        telegram: { phase: "active", connectedAt: 1 },
        feishu: { phase: "idle" },
        weixin: { phase: "needs-rebind", reason: "expired" },
      },
    });

    expect(status.channels.telegram?.phase).toBe("active");
    expect(ImPairingsResponseSchema.parse({
      paired: [{
        id: "pairing-1",
        channelId: "telegram",
        peer: { kind: "user", id: "u-1", displayName: "User" },
        agentId: "agent-1",
        conversationId: "conv-1",
        profileId: "default",
        createdAt: 1,
      }],
      pending: [{
        code: "123456",
        channelId: "feishu",
        peer: { kind: "group", id: "g-1" },
        createdAt: 1,
        expiresAt: 2,
      }],
    }).pending[0]?.code).toBe("123456");
  });

  test("parses outbound test-send request and response", () => {
    expect(ImSendTestRequestSchema.parse({
      channelId: "telegram",
      pairingId: "pairing-1",
      text: "hello",
    }).text).toBe("hello");

    expect(ImSendTestResponseSchema.parse({ messageId: "message-1" }).messageId).toBe("message-1");
  });

  test("rejects invalid channel ids, pairing codes, and extra fields", () => {
    expect(() => ImSendTestRequestSchema.parse({
      channelId: "discord",
      pairingId: "pairing-1",
      text: "hello",
    })).toThrow();
    expect(() => ImPairingsResponseSchema.parse({
      paired: [],
      pending: [{
        code: "123",
        channelId: "telegram",
        peer: { kind: "user", id: "u-1" },
        createdAt: 1,
        expiresAt: 2,
      }],
    })).toThrow();
    expect(() => ImStatusResponseSchema.parse({ channels: {}, extra: true })).toThrow();
  });
});
