import type { ChannelId, ChannelCapabilities, ChannelStatus } from "./channel";
import type { InboundMessage, OutboundMessage, PeerRef } from "./messages";

export interface SendResult {
  messageId: string;
}

export interface ImLogger {
  info(msg: string, ctx?: unknown): void;
  warn(msg: string, ctx?: unknown): void;
  error(msg: string, ctx?: unknown): void;
  debug(msg: string, ctx?: unknown): void;
}

export interface SecretsAccessor {
  get(key: string): Promise<string | null>;
}

export interface ChannelContext {
  profileId: string;
  stateDir: string;
  secrets: SecretsAccessor;
  onInbound: (msg: InboundMessage) => Promise<void>;
  onStatusChange: (status: ChannelStatus) => void;
  log: ImLogger;
}

export interface ChannelAdapter {
  readonly id: ChannelId;
  readonly capabilities: ChannelCapabilities;
  getStatus(): ChannelStatus;
  connect(ctx: ChannelContext): Promise<void>;
  disconnect(): Promise<void>;
  reload(ctx: ChannelContext): Promise<void>;
  send(msg: OutboundMessage): Promise<SendResult>;
  /**
   * Send a message to a peer that may not have a Pairing yet (e.g. the
   * initial pairing-code reply for an unbound IM peer). Channel adapters
   * resolve `peer` to their native identifier (chat_id for Telegram,
   * open_id/chat_id for Feishu, user_id@im.wechat for Weixin).
   */
  sendDirect(peer: PeerRef, msg: Omit<OutboundMessage, "pairingId">): Promise<SendResult>;
}
