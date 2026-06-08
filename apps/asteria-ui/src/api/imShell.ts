import { invoke } from "@tauri-apps/api/core";
import type { ChannelId } from "@vulture/protocol/src/v1/im";
import { detectTauriRuntime } from "../runtime/descriptorResolve";

/**
 * imShell — the single React-free surface over the IM Tauri shell commands the
 * channels UI (Plan 03) drives. Centralizing the command ids here (instead of
 * letting components call `invoke("im_…")` ad-hoc) prevents string drift and
 * gives the UI one mockable, type-checked boundary.
 *
 * Security (threat T-24.1-04): no wrapper logs its payload — this module emits
 * no log lines at all. Credential objects are forwarded straight to `invoke`
 * and never held, echoed, or stringified into any log output.
 *
 * Command ids are the EXACT identifiers registered on the Rust side. Tauri
 * converts a Rust command's snake_case parameter names to camelCase on the JS
 * boundary, so the arg keys below (e.g. `pairingId`, `sessionId`, `request`)
 * mirror the real command signatures verified in
 * apps/desktop-shell/src/commands/im.rs and Plan 01's DingTalk commands.
 */

/**
 * An opaque credential payload. The Rust side serializes whatever object it
 * receives under `request.credentials` into an opaque JSON string before it is
 * written to the local encrypted secret store (the same store as LLM provider
 * keys — NOT the OS keychain), so the UI may pass channel-specific fields
 * (Feishu: appId/appSecret/…, DingTalk: clientId/clientSecret/…) without this
 * layer pinning a shape. Plan 03 supplies the per-channel field set.
 */
export type ImCredentialPayload = Record<string, unknown>;

/**
 * Per-channel config object (mirrors the Rust `ChannelConfig`, snake_case wire).
 * `options` is free-form per channel; Plan 03 stores the bound `agentId` inside it.
 */
export interface ImChannelConfig {
  enabled: boolean;
  display_name?: string;
  options?: Record<string, unknown>;
}

/** The profile-local IM config (mirrors the Rust `ImConfig`). */
export interface ImConfig {
  telegram?: ImChannelConfig;
  feishu?: ImChannelConfig;
  dingtalk?: ImChannelConfig;
  weixin?: ImChannelConfig;
}

/** Args for approving a pending pairing (mirrors Rust `PairingCommitRequest`). */
export interface ImPairingCommitRequest {
  code: string;
  agentId: string;
  conversationId: string;
}

/**
 * WeChat QR login-start result (mirrors Rust `QrLoginStart`). Plan 03 renders
 * `qrData` only and never persists the session token.
 */
export interface ImWeixinLoginStart {
  qrData: string;
  sessionId: string;
}

/**
 * WeChat QR poll result (mirrors the Rust `QrLoginPoll` tagged union). Typed
 * loosely here; Plan 03 narrows on `status` and renders the QR state only,
 * never a session token.
 */
export interface ImWeixinLoginPoll {
  status: "pending" | "confirmed" | "expired";
  account?: Record<string, unknown>;
}

/**
 * Shell-local peer reference (snake_case wire from the Rust `PeerRef`). Distinct
 * from the HTTP `@vulture/im-protocol` `PeerRef` (camelCase) — keep them apart.
 */
export interface ImShellPeerRef {
  kind: "user" | "group";
  id: string;
  display_name?: string;
}

/** A pending pairing entry from the profile-local store (snake_case wire). */
export interface ImShellPendingEntry {
  code: string;
  channel_id: string;
  peer: ImShellPeerRef;
  created_at: number;
  expires_at: number;
}

/** An active pairing from the profile-local store (snake_case wire). */
export interface ImShellPairing {
  id: string;
  channel_id: string;
  peer: ImShellPeerRef;
  agent_id: string;
  conversation_id: string;
  profile_id: string;
  created_at: number;
}

/**
 * The profile-local pairings view (mirrors the Rust `PairingsView`). This is the
 * source of truth the channels modal drives its pending/active LISTS from, so the
 * lists update immediately after a shell write (commit/delete). Distinct from the
 * HTTP `imApi.listPairings` view, which reflects the backend im_host's live state.
 */
export interface ImShellPairingsView {
  pending: ImShellPendingEntry[];
  paired: ImShellPairing[];
}

const EMPTY_PAIRINGS: ImShellPairingsView = { pending: [], paired: [] };

function shellAvailable(): boolean {
  return detectTauriRuntime();
}

export const imShell = {
  feishu: {
    set: (credentials: ImCredentialPayload): Promise<void> =>
      shellAvailable()
        ? invoke("im_feishu_set_credentials", { request: { credentials } })
        : Promise.resolve(),
    clear: (): Promise<void> =>
      shellAvailable() ? invoke("im_feishu_clear_credentials") : Promise.resolve(),
    hasCredentials: (): Promise<boolean> =>
      shellAvailable() ? invoke("im_feishu_has_credentials") : Promise.resolve(false),
  },

  dingtalk: {
    set: (credentials: ImCredentialPayload): Promise<void> =>
      shellAvailable()
        ? invoke("im_dingtalk_set_credentials", { request: { credentials } })
        : Promise.resolve(),
    clear: (): Promise<void> =>
      shellAvailable() ? invoke("im_dingtalk_clear_credentials") : Promise.resolve(),
    hasCredentials: (): Promise<boolean> =>
      shellAvailable() ? invoke("im_dingtalk_has_credentials") : Promise.resolve(false),
  },

  weixin: {
    loginStart: (): Promise<ImWeixinLoginStart> =>
      shellAvailable()
        ? invoke("im_weixin_login_start")
        : Promise.reject(new Error("请在 Vulture 桌面 App 中使用微信扫码登录")),
    loginPoll: (sessionId: string): Promise<ImWeixinLoginPoll> =>
      shellAvailable()
        ? invoke("im_weixin_login_poll", { sessionId })
        : Promise.reject(new Error("请在 Vulture 桌面 App 中使用微信扫码登录")),
  },

  pairing: {
    list: (): Promise<ImShellPairingsView> =>
      shellAvailable() ? invoke("im_list_pairings") : Promise.resolve(EMPTY_PAIRINGS),
    commit: (request: ImPairingCommitRequest): Promise<unknown> =>
      shellAvailable() ? invoke("im_pairing_commit", { request }) : Promise.resolve(undefined),
    pendingDelete: (code: string): Promise<void> =>
      shellAvailable() ? invoke("im_pending_delete", { code }) : Promise.resolve(),
    delete: (pairingId: string): Promise<void> =>
      shellAvailable() ? invoke("im_pairing_delete", { pairingId }) : Promise.resolve(),
  },

  setChannelConfig: (channel: ChannelId, config: ImChannelConfig): Promise<ImConfig> =>
    shellAvailable()
      ? invoke("im_set_channel_config", { request: { channel, config } })
      : Promise.resolve({}),

  getConfig: (): Promise<ImConfig> =>
    shellAvailable() ? invoke("im_get_config") : Promise.resolve({}),
};
