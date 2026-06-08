import { z } from "zod";

export const ChannelIdSchema = z.enum(["telegram", "feishu", "weixin", "dingtalk"]);
export type ChannelId = z.infer<typeof ChannelIdSchema>;

export const ChannelStatusSchema = z.discriminatedUnion("phase", [
  z.object({ phase: z.literal("idle") }),
  z.object({ phase: z.literal("connecting") }),
  z.object({ phase: z.literal("active"), connectedAt: z.number() }),
  z.object({ phase: z.literal("offline"), reason: z.string().optional() }),
  z.object({ phase: z.literal("error"), error: z.string() }),
  z.object({ phase: z.literal("needs-rebind"), reason: z.string() }),
]);
export type ChannelStatus = z.infer<typeof ChannelStatusSchema>;

export const ChannelCapabilitiesSchema = z.object({
  text: z.literal(true),
  media: z.object({
    image: z.boolean(),
    file: z.boolean(),
    audio: z.boolean(),
  }),
  groups: z.boolean(),
  mentions: z.boolean(),
  reply: z.boolean(),
  streaming: z.boolean(),
  typingIndicator: z.boolean(),
  cardMessages: z.boolean().optional(),
});
export type ChannelCapabilities = z.infer<typeof ChannelCapabilitiesSchema>;
