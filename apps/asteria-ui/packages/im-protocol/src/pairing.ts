import { z } from "zod";
import { ChannelIdSchema } from "./channel";
import { PeerRefSchema } from "./messages";

export const PairingCodeSchema = z
  .string()
  .regex(/^\d{6}$/, "pairing code must be 6 digits");

export const PairingSchema = z.object({
  id: z.string(),
  peer: PeerRefSchema,
  channelId: ChannelIdSchema,
  agentId: z.string(),
  conversationId: z.string(),
  profileId: z.string(),
  createdAt: z.number(),
});
export type Pairing = z.infer<typeof PairingSchema>;

export const PendingPairingSchema = z.object({
  code: PairingCodeSchema,
  channelId: ChannelIdSchema,
  peer: PeerRefSchema,
  createdAt: z.number(),
  expiresAt: z.number(),
});
export type PendingPairing = z.infer<typeof PendingPairingSchema>;

export const PairingCommitRequestSchema = z.object({
  code: PairingCodeSchema,
  agentId: z.string(),
});
export type PairingCommitRequest = z.infer<typeof PairingCommitRequestSchema>;

export const PairingCommitResponseSchema = z.object({
  ok: z.literal(true),
  pairing: PairingSchema,
});
export type PairingCommitResponse = z.infer<typeof PairingCommitResponseSchema>;

export const PairingCommitErrorSchema = z.object({
  ok: z.literal(false),
  reason: z.enum(["expired", "not-found", "agent-missing"]),
});
export type PairingCommitError = z.infer<typeof PairingCommitErrorSchema>;
