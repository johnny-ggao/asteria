import { describe, expect, test } from "bun:test";
import {
  PairingSchema,
  PendingPairingSchema,
  PairingCommitRequestSchema,
} from "./pairing";

describe("PairingSchema", () => {
  test("valid pairing", () => {
    expect(
      PairingSchema.safeParse({
        id: "p1",
        peer: { kind: "user", id: "u" },
        channelId: "telegram",
        agentId: "agent-1",
        conversationId: "conv-1",
        profileId: "default",
        createdAt: 0,
      }).success,
    ).toBe(true);
  });
});

describe("PendingPairingSchema", () => {
  test("valid pending entry", () => {
    expect(
      PendingPairingSchema.safeParse({
        code: "482917",
        channelId: "telegram",
        peer: { kind: "user", id: "u" },
        createdAt: 0,
        expiresAt: 1,
      }).success,
    ).toBe(true);
  });

  test("rejects code longer than 6", () => {
    expect(
      PendingPairingSchema.safeParse({
        code: "1234567",
        channelId: "telegram",
        peer: { kind: "user", id: "u" },
        createdAt: 0,
        expiresAt: 1,
      }).success,
    ).toBe(false);
  });
});

describe("PairingCommitRequestSchema", () => {
  test("commit takes code + agentId", () => {
    expect(
      PairingCommitRequestSchema.safeParse({
        code: "482917",
        agentId: "agent-1",
      }).success,
    ).toBe(true);
  });
});
