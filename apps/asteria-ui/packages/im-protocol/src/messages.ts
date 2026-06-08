import { z } from "zod";
import { ChannelIdSchema } from "./channel";

export const PeerRefSchema = z.object({
  kind: z.enum(["user", "group"]),
  id: z.string().min(1),
  displayName: z.string().optional(),
});
export type PeerRef = z.infer<typeof PeerRefSchema>;

export const AttachmentSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("image"),
    url: z.string(),
    mimeType: z.string(),
    sizeBytes: z.number().optional(),
  }),
  z.object({
    kind: z.literal("file"),
    url: z.string(),
    fileName: z.string(),
    mimeType: z.string(),
    sizeBytes: z.number().optional(),
  }),
  z.object({
    kind: z.literal("audio"),
    url: z.string(),
    durationSec: z.number().optional(),
  }),
]);
export type Attachment = z.infer<typeof AttachmentSchema>;

export const OutboundAttachmentSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("image"),
    source: z.union([
      z.object({ type: z.literal("url"), url: z.string() }),
      z.object({ type: z.literal("path"), path: z.string() }),
    ]),
    caption: z.string().optional(),
  }),
  z.object({
    kind: z.literal("file"),
    source: z.union([
      z.object({ type: z.literal("url"), url: z.string() }),
      z.object({ type: z.literal("path"), path: z.string() }),
    ]),
    fileName: z.string().optional(),
    caption: z.string().optional(),
  }),
]);
export type OutboundAttachment = z.infer<typeof OutboundAttachmentSchema>;

export const InboundMessageSchema = z.object({
  channelId: ChannelIdSchema,
  peer: PeerRefSchema,
  threadId: z.string().optional(),
  mentioned: z.boolean().optional(),
  replyTo: z
    .object({
      messageId: z.string(),
      text: z.string().optional(),
    })
    .optional(),
  text: z.string().optional(),
  attachments: z.array(AttachmentSchema).optional(),
  rawId: z.string(),
  receivedAt: z.number(),
});
export type InboundMessage = z.infer<typeof InboundMessageSchema>;

export const OutboundMessageSchema = z.object({
  pairingId: z.string(),
  text: z.string().optional(),
  attachments: z.array(OutboundAttachmentSchema).optional(),
  replyTo: z.string().optional(),
  streamingHandle: z.string().optional(),
});
export type OutboundMessage = z.infer<typeof OutboundMessageSchema>;
