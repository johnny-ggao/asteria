import { describe, expect, test } from "bun:test";
import {
  PeerRefSchema,
  AttachmentSchema,
  InboundMessageSchema,
  OutboundMessageSchema,
} from "./messages";

describe("PeerRefSchema", () => {
  test("user peer", () => {
    expect(
      PeerRefSchema.safeParse({ kind: "user", id: "123" }).success,
    ).toBe(true);
  });
  test("group peer with displayName", () => {
    expect(
      PeerRefSchema.safeParse({ kind: "group", id: "g1", displayName: "Design" })
        .success,
    ).toBe(true);
  });
});

describe("AttachmentSchema", () => {
  test("image attachment", () => {
    expect(
      AttachmentSchema.safeParse({
        kind: "image",
        url: "https://example/x.jpg",
        mimeType: "image/jpeg",
      }).success,
    ).toBe(true);
  });
});

describe("InboundMessageSchema", () => {
  test("minimal text inbound", () => {
    expect(
      InboundMessageSchema.safeParse({
        channelId: "telegram",
        peer: { kind: "user", id: "1" },
        rawId: "100",
        receivedAt: 0,
        text: "hi",
      }).success,
    ).toBe(true);
  });

  test("inbound with attachments + reply", () => {
    expect(
      InboundMessageSchema.safeParse({
        channelId: "telegram",
        peer: { kind: "group", id: "g" },
        threadId: "t",
        mentioned: true,
        replyTo: { messageId: "99", text: "prev" },
        rawId: "101",
        receivedAt: 1,
        attachments: [
          { kind: "image", url: "u", mimeType: "image/png" },
        ],
      }).success,
    ).toBe(true);
  });
});

describe("OutboundMessageSchema", () => {
  test("text-only outbound", () => {
    expect(
      OutboundMessageSchema.safeParse({
        pairingId: "p1",
        text: "hello",
      }).success,
    ).toBe(true);
  });
});
