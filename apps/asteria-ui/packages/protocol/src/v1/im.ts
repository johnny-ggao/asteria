import { z } from "zod";
import {
  type ChannelId,
  ChannelIdSchema,
  type ChannelStatus,
  ChannelStatusSchema,
  type Pairing,
  PairingSchema,
  type PendingPairing,
  PendingPairingSchema,
} from "@vulture/im-protocol";

const NonEmptyStringSchema = z.string().trim().min(1);

export type { ChannelId, ChannelStatus, Pairing, PendingPairing };

export const ImChannelStatusesSchema = z
  .object({
    telegram: ChannelStatusSchema.optional(),
    feishu: ChannelStatusSchema.optional(),
    weixin: ChannelStatusSchema.optional(),
    dingtalk: ChannelStatusSchema.optional(),
  })
  .strict();
export type ImChannelStatuses = z.infer<typeof ImChannelStatusesSchema>;

export const ImStatusResponseSchema = z
  .object({
    channels: ImChannelStatusesSchema,
  })
  .strict();
export type ImStatusResponse = z.infer<typeof ImStatusResponseSchema>;

export const ImPairingsResponseSchema = z
  .object({
    paired: z.array(PairingSchema),
    pending: z.array(PendingPairingSchema),
  })
  .strict();
export type ImPairingsResponse = z.infer<typeof ImPairingsResponseSchema>;

export const ImSendTestRequestSchema = z
  .object({
    channelId: ChannelIdSchema,
    pairingId: NonEmptyStringSchema,
    text: NonEmptyStringSchema,
  })
  .strict();
export type ImSendTestRequest = z.infer<typeof ImSendTestRequestSchema>;

export const ImSendTestResponseSchema = z
  .object({
    messageId: NonEmptyStringSchema,
  })
  .strict();
export type ImSendTestResponse = z.infer<typeof ImSendTestResponseSchema>;
