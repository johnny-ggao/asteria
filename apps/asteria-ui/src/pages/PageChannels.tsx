/**
 * PageChannels — Message Channels page.
 * Ported from .design-handoff/project/shared/pages-rest.jsx PageChannels.
 *
 * Design constraints:
 *   - Reuses conn-* visual pattern (summary + card grid)
 *     from connections.css — class names are identical.
 *   - CHAN_DEFS: 钉钉 / 微信 / 飞书 with inline brand SVG marks (visual KEEP).
 *   - ChanCard: conn-card with on-card agent row; click opens agent-picker amod.
 *   - Gear on card opens full channel settings (credentials, pairing, enable).
 *     - Agent picker: .chan-agent-list / .chan-agent-pick (radio select in amod).
 *     - Credential form: FormRow inputs (dingtalk/feishu) OR .chan-qr-block (wechat).
 *     - Pairing stats: .pdraw-usage.
 *   - Dead appearance variant: _UnusedChanConnectModal / .chan-modal* — NOT ported.
 *
 * Plan 24.1-03 wiring (this file):
 *   - Live state is assembled on mount from imApi.getStatus + imApi.listPairings
 *     (HTTP, via useApiClient) and imShell.getConfig + has-credentials probes +
 *     imShell.pairing.list (shell). The old static demo state map is GONE.
 *   - Two pairing sources are kept distinct: HTTP status/pairings drive the
 *     top-level summary counts + per-card live channel phase; the SHELL
 *     pairings_store (imShell.pairing.list) drives the modal's pending/active
 *     lists so they update immediately after a shell write.
 *   - Credentials are saved via imShell.feishu.set / imShell.dingtalk.set — the
 *     form never reads back a stored secret (T-24.1-07); only a has-credentials
 *     boolean is rendered. enable/disable + agent binding via setChannelConfig
 *     (bound agentId stored in ChannelConfig.options.agentId; D-05).
 *   - Failures surface as inline `error: string | null` state per CLAUDE.md —
 *     no console, no toast.
 *
 * Decisions referenced:
 *   - D-02 secrets via shell (local encrypted secret store, same as LLM keys — NOT the OS keychain) — UI never persists a secret itself.
 *   - D-05 each pairing binds exactly one agent_id.
 *   - D-06 conversationId derived as `im:${channelId}:${peerId}`.
 *
 * channels.css adds chan-* specific rules;
 * conn-* / pdraw-* body classes / set2-auth-tag / chip-* from connections.css are already loaded.
 */

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { Modal } from "../components/modal/Modal";
import { FormRow, PdrawSection } from "./settings/shared";
import { useApiClient, useBootstrap } from "../runtime/RuntimeProvider";
import {
  imApi,
  imShell,
  type ChannelId,
  type ChannelStatus,
  type ImConfig,
  type ImShellPairing,
  type ImShellPairingsView,
  type ImShellPendingEntry,
} from "../api/im";
import type { NavId } from "../shell/Sidebar";
import { PagePairings } from "./PagePairings";

// ─── Types ────────────────────────────────────────────────────────────────────

/** UI status variant — maps onto the existing conn-card status-* CSS classes. */
type ChanStatus = "ok" | "pending" | "off";

/** Live per-channel state assembled from status + config + pairings + probes. */
interface ChanState {
  status: ChanStatus;
  agent: string | null;
  enabled: boolean;
  hasCredentials: boolean;
  users: number;
  groups: number;
  pending: number;
  account: string;
  since: string;
  /** Profile-local pending pairings for THIS channel (drives the modal rows). */
  pendingEntries: ImShellPendingEntry[];
  /** Profile-local active pairings for THIS channel (drives the modal rows). */
  pairedEntries: ImShellPairing[];
}

interface ChanDef {
  id: ChannelId;
  name: string;
  sub: string;
  mark: React.ReactNode; // inline SVG
  bg: string;
  cta: string;
  counters: [string, number][];
  docHref: string | null;
  connectKind: "form-dingtalk" | "form-feishu" | "wechat-qr";
}

interface ChanAgent {
  id: string;
  name: string;
  mark: string;
  desc: string;
}

// ─── Data ─────────────────────────────────────────────────────────────────────

// Dingtalk mark SVG (Ant Design DingtalkOutlined path)
const DingtalkMark = (
  <svg width="22" height="22" viewBox="0 0 1024 1024" fill="#0089FF">
    <path d="M573.7 252.5C422.5 197.4 201.3 96.7 201.3 96.7c-15.7-4.1-17.9 11.1-17.9 11.1-5 61.1 33.6 160.5 53.6 182.8 19.9 22.3 319.1 113.7 319.1 113.7S326 357.9 270.5 341.9c-55.6-16-37.9 17.8-37.9 17.8 11.4 61.7 64.9 131.8 107.2 138.4 42.2 6.6 220.1 4 220.1 4s-35.5 4.1-93.2 11.9c-42.7 5.8-97 12.5-111.1 17.8-33.1 12.5 24 62.6 24 62.6 84.7 76.8 129.7 50.5 129.7 50.5 33.3-10.7 61.4-18.5 85.2-24.2L565 743.1h84.6L603 928l205.3-271.9H700.8l22.3-38.7c.3.5.4.8.4.8S799.8 496.1 829 433.8l.6-1h-.1c5-10.8 8.6-19.7 10-25.8 17-71.3-114.5-99.4-265.8-154.5z" />
  </svg>
);

// WeChat mark SVG
const WechatMark = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="#07C160">
    <path d="M9 4C5 4 2 6.6 2 10c0 1.7.8 3.3 2.2 4.4L3 17l3-1.5c.7.2 1.5.3 2.3.3-.2-.6-.3-1.1-.3-1.7 0-3.3 3.3-6 7.5-6 .3 0 .6 0 .9.1C15.7 5.7 12.6 4 9 4zM6.5 7.5a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm5 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm4 4c-3.6 0-6.5 2.4-6.5 5.3 0 1.6.9 3 2.3 4l-.5 2 2.5-1.4c.7.2 1.4.3 2.2.3 3.6 0 6.5-2.4 6.5-5.3 0-2.9-2.9-5.3-6.5-5.3zM13 13.5a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6zm5 0a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6z" />
  </svg>
);

// Feishu mark SVG
const FeishuMark = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="#3370FF">
    <path d="M3 12l9-7 9 7-2 2-7-5.5L5 14l-2-2zM3 17l9-5 9 5-2 2-7-3.9L5 19l-2-2z" />
  </svg>
);

const CHAN_DEFS: ChanDef[] = [
  {
    id: "dingtalk",
    name: "钉钉",
    sub: "钉钉机器人",
    mark: DingtalkMark,
    bg: "oklch(0.97 0.02 230)",
    cta: "设置机器人",
    counters: [["已配对用户", 0], ["已配对群聊", 0], ["待处理请求", 0]],
    docHref: "#",
    connectKind: "form-dingtalk",
  },
  {
    id: "weixin",
    name: "微信",
    sub: "微信ClawBot",
    mark: WechatMark,
    bg: "oklch(0.97 0.04 145)",
    cta: "绑定微信账号",
    counters: [["已配对用户", 0], ["不支持群聊配对", 0], ["待处理请求", 0]],
    docHref: null,
    connectKind: "wechat-qr",
  },
  {
    id: "feishu",
    name: "飞书",
    sub: "飞书机器人",
    mark: FeishuMark,
    bg: "oklch(0.96 0.03 260)",
    cta: "设置机器人",
    counters: [["已配对用户", 0], ["已配对群聊", 0], ["待处理请求", 0]],
    docHref: "#",
    connectKind: "form-feishu",
  },
];

type ChanStateMap = Record<string, ChanState>;

/** A channel with no live data yet — every card starts off/unconfigured. */
function emptyChanState(): ChanState {
  return {
    status: "off",
    agent: null,
    enabled: false,
    hasCredentials: false,
    users: 0,
    groups: 0,
    pending: 0,
    account: "尚未连接",
    since: "尚未连接",
    pendingEntries: [],
    pairedEntries: [],
  };
}

// ─── Live-state assembly (pure helpers, React-free) ────────────────────────────

/** Opt out of Linear grayscale for channel marks that keep brand colors. */
function channelMarkClass(base: string, _channel: ChanDef): string {
  return `${base} mark-brand-color`;
}

/** Read the bound agentId stashed in a ChannelConfig.options. */
function boundAgentId(cfg: ImConfig | null, channel: ChannelId): string | null {
  const ch = cfg?.[channel];
  const opt = ch?.options;
  if (opt && typeof opt === "object" && typeof (opt as Record<string, unknown>).agentId === "string") {
    return (opt as Record<string, unknown>).agentId as string;
  }
  return null;
}

/**
 * Map a live HTTP ChannelStatus phase + local config/credential facts onto the
 * UI status variant. Explicit, total switch over the phase union.
 */
function deriveStatus(
  phase: ChannelStatus["phase"] | null,
  enabled: boolean,
  hasCredentials: boolean,
  pendingCount: number,
): ChanStatus {
  switch (phase) {
    case "active":
      return "ok";
    case "connecting":
      return "pending";
    case "needs-rebind":
      return "pending";
    case "error":
      return "off";
    case "offline":
    case "idle":
    case null:
    default:
      // No live channel: still surface a pending hint when work is queued or the
      // channel is enabled-but-not-yet-active; otherwise off.
      if (pendingCount > 0) {return "pending";}
      if (enabled && hasCredentials) {return "pending";}
      return "off";
  }
}

/** Build the per-card ChanState map from all live sources. */
function assembleStates(
  statusByChannel: Partial<Record<ChannelId, ChannelStatus>>,
  config: ImConfig | null,
  creds: Partial<Record<ChannelId, boolean>>,
  shellPairings: ImShellPairingsView | null,
): ChanStateMap {
  const map: ChanStateMap = {};
  for (const def of CHAN_DEFS) {
    const channel = def.id;
    const phase = statusByChannel[channel]?.phase ?? null;
    const cfg = config?.[channel];
    const enabled = cfg?.enabled ?? false;
    const hasCredentials = creds[channel] ?? false;

    const paired = (shellPairings?.paired ?? []).filter((p) => p.channel_id === channel);
    const pendingEntries = (shellPairings?.pending ?? []).filter((p) => p.channel_id === channel);
    const users = paired.filter((p) => p.peer.kind === "user").length;
    const groups = paired.filter((p) => p.peer.kind === "group").length;
    const pending = pendingEntries.length;

    const status = deriveStatus(phase, enabled, hasCredentials, pending);
    const account =
      hasCredentials
        ? (cfg?.display_name ?? "已配置")
        : def.connectKind === "wechat-qr"
          ? "等待扫码…"
          : "需要凭证";
    const since =
      status === "ok"
        ? "已连接"
        : status === "pending"
          ? "等待确认"
          : "尚未连接";

    map[channel] = {
      status,
      agent: boundAgentId(config, channel),
      enabled,
      hasCredentials,
      users,
      groups,
      pending,
      account,
      since,
      pendingEntries,
      pairedEntries: paired,
    };
  }
  return map;
}

// ─── ChanAgentList ────────────────────────────────────────────────────────────

interface ChanAgentListProps {
  channelId: ChannelId;
  agents: ChanAgent[];
  selectedId: string | null;
  busy: boolean;
  onPick: (agentId: string) => void;
}

function ChanAgentList({
  channelId,
  agents,
  selectedId,
  busy,
  onPick,
}: ChanAgentListProps) {
  return (
    <div className="chan-agent-list">
      {agents.map((a) => (
        <label
          key={a.id}
          className={"chan-agent-pick" + (selectedId === a.id ? " is-sel" : "")}
        >
          <input
            type="radio"
            name={"ch-agent-" + channelId}
            checked={selectedId === a.id}
            disabled={busy}
            onChange={() => onPick(a.id)}
          />
          <span className="chan-agent-pick-mark">{a.mark}</span>
          <span className="chan-agent-pick-text">
            <span className="chan-agent-pick-name">{a.name}</span>
            <span className="chan-agent-pick-desc">{a.desc}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

// ─── ChanAgentPickerModal ─────────────────────────────────────────────────────

interface ChanAgentPickerModalProps {
  channel: ChanDef;
  st: ChanState;
  agents: ChanAgent[];
  busy: boolean;
  onClose: () => void;
  onPick: (agentId: string) => void;
}

function ChanAgentPickerModal({
  channel,
  st,
  agents,
  busy,
  onClose,
  onPick,
}: ChanAgentPickerModalProps) {
  return (
    <div className="chan-agent-picker">
      <header className="pdraw-h chan-agent-picker-h">
        <div
          className={channelMarkClass("pdraw-h-mark chan-settings-mark", channel)}
          style={{ background: channel.bg }}
        >
          {channel.mark}
        </div>
        <div className="pdraw-h-text">
          <div className="pdraw-h-name">选择处理智能体</div>
          <div className="pdraw-h-sub meta-mono">
            {channel.name} · 入站消息由所选智能体处理
          </div>
        </div>
        <button
          className="btn-icon"
          type="button"
          onClick={onClose}
          title="关闭(Esc)"
          aria-label="关闭"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
          >
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </header>
      <div className="pdraw-body chan-agent-picker-body">
        <ChanAgentList
          channelId={channel.id}
          agents={agents}
          selectedId={st.agent}
          busy={busy}
          onPick={onPick}
        />
      </div>
    </div>
  );
}

// ─── ChanWeixinBindModal ──────────────────────────────────────────────────────

interface ChanWeixinBindModalProps {
  channel: ChanDef;
  onClose: () => void;
}

function ChanWeixinBindModal({ channel, onClose }: ChanWeixinBindModalProps) {
  return (
    <div className="chan-weixin-bind-modal">
      <header className="pdraw-h chan-agent-picker-h">
        <div
          className={channelMarkClass("pdraw-h-mark chan-settings-mark", channel)}
          style={{ background: channel.bg }}
        >
          {channel.mark}
        </div>
        <div className="pdraw-h-text">
          <div className="pdraw-h-name">绑定微信</div>
          <div className="pdraw-h-sub meta-mono">
            扫码登录个人微信,登录后发送一条消息完成配对
          </div>
        </div>
        <button
          className="btn-icon"
          type="button"
          onClick={onClose}
          title="关闭(Esc)"
          aria-label="关闭"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
          >
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </header>
      <div className="pdraw-body chan-weixin-bind-body">
        <WechatQrBlock />
      </div>
    </div>
  );
}

// ─── ChanCard ─────────────────────────────────────────────────────────────────

interface ChanCardProps {
  ch: ChanDef;
  st: ChanState;
  chanAgents: ChanAgent[];
  onOpenPicker: () => void;
  onOpenSettings: () => void;
  onOpenWeixinBind: () => void;
  triggerRef: (el: HTMLButtonElement | null) => void;
}

function ChanCard({
  ch,
  st,
  chanAgents,
  onOpenPicker,
  onOpenSettings,
  onOpenWeixinBind,
  triggerRef,
}: ChanCardProps) {
  const ag = chanAgents.find((a) => a.id === st.agent);
  const isWeixin = ch.id === "weixin";
  const isFormChannel = ch.connectKind === "form-dingtalk" || ch.connectKind === "form-feishu";
  const showWeixinBind = isWeixin && st.status !== "ok";
  const showSetupBot = isFormChannel && st.status !== "ok";
  const showFootAction = showWeixinBind || showSetupBot;
  const showFootMeta =
    !showFootAction && (st.status === "ok" || st.account !== st.since);

  return (
    <div className={"conn-card chan-card status-" + st.status}>
      <div className="chan-card-body">
        <div className="chan-card-head">
          <div
            className={channelMarkClass("conn-card-mark", ch)}
            style={{ background: ch.bg }}
          >
            {ch.mark}
          </div>
          <div className="chan-card-head-main">
            <div className="chan-card-title-row">
              <div className="conn-card-name">{ch.name}</div>
              {st.status === "ok" && (
                <span className="chip chip-success">
                  <span className="chip-dot" />
                  已关联
                </span>
              )}
              {st.status === "pending" && (
                <span className="chip chip-warning">
                  <span className="chip-dot" />
                  待确认
                </span>
              )}
              {st.status === "off" && (
                <span className="chip conn-chip-off">未关联</span>
              )}
            </div>
            <div className="conn-card-desc">
              {st.status === "ok"
                ? (
                  <>
                    {st.users} 个用户 · {st.groups} 个群
                    {st.pending > 0 ? ` · ${st.pending} 条待处理` : ""}
                  </>
                )
                : st.status === "pending"
                  ? <>等待完成配对{st.pending > 0 ? ` · ${st.pending} 条待处理` : ""}</>
                  : <>{ch.sub} · 在群聊或私聊中和你的智能体协作</>}
            </div>
          </div>
        </div>

        <button
          type="button"
          ref={triggerRef}
          className="chan-card-agent"
          onClick={onOpenPicker}
          aria-label="选择处理智能体"
        >
          <span className="chan-card-agent-l">处理智能体</span>
          <span className="chan-card-agent-val">
            <span className="chan-card-agent-mark">{ag?.mark ?? "?"}</span>
            <span className="chan-card-agent-name">
              {ag?.name ?? "选择智能体"}
            </span>
            <svg
              className="chan-card-agent-chev"
              width="12"
              height="12"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <path d="M6 4l4 4-4 4" />
            </svg>
          </span>
        </button>

        {showFootMeta && (
          <div className="conn-card-foot chan-card-meta">
            <span className="conn-card-acct meta-mono">{st.account}</span>
            {st.account !== st.since && (
              <span className="conn-card-use meta-mono">{st.since}</span>
            )}
          </div>
        )}
      </div>

      {showWeixinBind && (
        <div className="chan-card-actions">
          <button
            type="button"
            className="btn btn-sm btn-primary chan-card-cta"
            onClick={onOpenWeixinBind}
          >
            绑定微信
          </button>
        </div>
      )}
      {showSetupBot && (
        <div className="chan-card-actions">
          <button
            type="button"
            className="btn btn-sm btn-primary chan-card-cta"
            onClick={onOpenSettings}
          >
            {ch.cta}
          </button>
        </div>
      )}
    </div>
  );
}

// ─── WechatQrBlock (wired) ─────────────────────────────────────────────────────

/** UI phase for the WeChat QR login flow. */
type WeixinQrPhase =
  | { kind: "loading" }
  | { kind: "waiting"; qrData: string }
  | { kind: "confirmed" }
  | { kind: "expired" }
  | { kind: "error"; message: string };

const WEIXIN_POLL_INTERVAL_MS = 2000;
const WEIXIN_POLL_MAX_ATTEMPTS = 45; // ~90s bound, matches the shell's 60s+ timeout

/**
 * Wired WeChat QR login. On mount it calls imShell.weixin.loginStart(), renders
 * the returned qrData as a QR image, and polls imShell.weixin.loginPoll(sessionId)
 * in a BOUNDED loop. The session token is NEVER rendered as text or logged (D-10);
 * only the QR image + a coarse status label are shown. loginStart/poll rejection
 * (or an "expired" poll) degrades to an honest error state — no fake success.
 */
function WechatQrBlock() {
  const [phase, setPhase] = useState<WeixinQrPhase>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;

    const clearTimer = () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    };

    const poll = async (sessionId: string) => {
      if (cancelled) {return;}
      attempts += 1;
      if (attempts > WEIXIN_POLL_MAX_ATTEMPTS) {
        if (!cancelled) {setPhase({ kind: "expired" });}
        return;
      }
      try {
        const res = await imShell.weixin.loginPoll(sessionId);
        if (cancelled) {return;}
        if (res.status === "confirmed") {
          setPhase({ kind: "confirmed" });
          return;
        }
        if (res.status === "expired") {
          setPhase({ kind: "expired" });
          return;
        }
        // pending → keep polling
        timer = setTimeout(() => void poll(sessionId), WEIXIN_POLL_INTERVAL_MS);
      } catch (err) {
        if (!cancelled) {
          setPhase({ kind: "error", message: err instanceof Error ? err.message : "扫码登录失败" });
        }
      }
    };

    imShell.weixin
      .loginStart()
      .then((start) => {
        if (cancelled) {return;}
        setPhase({ kind: "waiting", qrData: start.qrData });
        timer = setTimeout(() => void poll(start.sessionId), WEIXIN_POLL_INTERVAL_MS);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setPhase({ kind: "error", message: err instanceof Error ? err.message : "无法发起扫码登录" });
        }
      });

    return () => {
      cancelled = true;
      clearTimer();
    };
  }, []);

  if (phase.kind === "error") {
    return (
      <div className="chan-qr-block chan-qr-error" role="alert">
        <div className="chan-qr-side">
          <div className="chan-qr-title">暂时无法登录</div>
          <div className="chan-qr-sub">{phase.message}</div>
        </div>
      </div>
    );
  }

  if (phase.kind === "expired") {
    return (
      <div className="chan-qr-block chan-qr-expired" role="alert">
        <div className="chan-qr-side">
          <div className="chan-qr-title">二维码已过期</div>
          <div className="chan-qr-sub">请重新打开此渠道以获取新的二维码。</div>
        </div>
      </div>
    );
  }

  if (phase.kind === "confirmed") {
    return (
      <div className="chan-qr-block chan-qr-confirmed">
        <div className="chan-qr-side">
          <div className="chan-qr-title">已扫码确认</div>
          <div className="chan-qr-sub">登录已确认,给你的微信发送一条消息即可完成配对。</div>
        </div>
      </div>
    );
  }

  const statusLabel = phase.kind === "loading" ? "正在获取二维码…" : "等待扫码…";

  return (
    <div className="chan-qr-block">
      <div className="chan-qr-wrap">
        {phase.kind === "waiting" ? (
          <img className="chan-qr-img" src={phase.qrData} alt="微信登录二维码" width={156} height={156} />
        ) : (
          <div className="chan-qr-img chan-qr-placeholder" style={{ width: 156, height: 156 }} />
        )}
      </div>
      <div className="chan-qr-side">
        <div className="chan-qr-title">用微信扫一扫</div>
        <div className="chan-qr-sub">
          扫码后请在微信中点击确认登录。授权完成后,给你的微信发送一条消息即可完成配对。
        </div>
        <div className="meta-mono" style={{ fontSize: 11, color: "var(--text-3)", marginTop: 8 }}>
          <span
            className="chip-dot is-warn"
            style={{ display: "inline-block", marginRight: 4, verticalAlign: 1 }}
          />
          {statusLabel}
        </div>
      </div>
    </div>
  );
}

// ─── PairingRows ───────────────────────────────────────────────────────────────

interface PairingRowsProps {
  pending: ImShellPendingEntry[];
  paired: ImShellPairing[];
  boundAgent: string | null;
  busy: boolean;
  onApprove: (entry: ImShellPendingEntry) => void;
  onReject: (entry: ImShellPendingEntry) => void;
  onRevoke: (pairing: ImShellPairing) => void;
}

/**
 * Pending + active pairing lists with per-row actions. There is deliberately NO
 * bulk/auto-approve control — each Approve is an explicit per-row action (D-04
 * allow-list integrity). Approve is blocked when no agent is bound (D-05).
 */
function PairingRows({
  pending,
  paired,
  boundAgent,
  busy,
  onApprove,
  onReject,
  onRevoke,
}: PairingRowsProps) {
  return (
    <div className="chan-pairings">
      {!boundAgent && pending.length > 0 && (
        <div className="chan-pairing-block-msg" role="alert">
          请先在上方绑定处理智能体,然后才能批准配对。
        </div>
      )}

      <div className="chan-pairing-group chan-pairing-pending">
        <div className="chan-pairing-group-h meta-mono">待处理 ({pending.length})</div>
        {pending.length === 0 ? (
          <div className="chan-pairing-empty meta-mono">暂无待处理配对</div>
        ) : (
          pending.map((p) => (
            <div key={p.code} className="chan-pairing-row">
              <span className="chan-pairing-peer">
                {p.peer.kind === "group" ? "群聊" : "用户"} · {p.peer.display_name ?? p.peer.id}
              </span>
              <span style={{ flex: 1 }} />
              <button
                className="btn btn-sm btn-primary chan-pairing-approve"
                type="button"
                disabled={busy || !boundAgent}
                onClick={() => onApprove(p)}
              >
                批准
              </button>
              <button
                className="btn btn-sm chan-pairing-reject"
                type="button"
                disabled={busy}
                onClick={() => onReject(p)}
              >
                拒绝
              </button>
            </div>
          ))
        )}
      </div>

      <div className="chan-pairing-group chan-pairing-active">
        <div className="chan-pairing-group-h meta-mono">已配对 ({paired.length})</div>
        {paired.length === 0 ? (
          <div className="chan-pairing-empty meta-mono">暂无已配对发送者</div>
        ) : (
          paired.map((p) => (
            <div key={p.id} className="chan-pairing-row">
              <span className="chan-pairing-peer">
                {p.peer.kind === "group" ? "群聊" : "用户"} · {p.peer.display_name ?? p.peer.id}
              </span>
              <span style={{ flex: 1 }} />
              <button
                className="btn btn-sm pdraw-danger chan-pairing-revoke"
                type="button"
                disabled={busy}
                onClick={() => onRevoke(p)}
              >
                撤销
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ─── CredentialForm ───────────────────────────────────────────────────────────

interface CredentialFormProps {
  ch: ChanDef;
  st: ChanState;
  onSave: (idValue: string, secretValue: string, extra: Record<string, string>) => void;
}

/**
 * Controlled credential form. Inputs are LOCAL-only and are NEVER pre-filled from
 * storage — there is no read-back path (T-24.1-07). Save forwards the entered
 * values straight to the shell wrapper; the card reflects has-credentials after.
 */
function CredentialForm({ ch, st, onSave }: CredentialFormProps) {
  const isDingtalk = ch.id === "dingtalk";
  const [idValue, setIdValue] = useState("");
  const [secretValue, setSecretValue] = useState("");
  const [verificationToken, setVerificationToken] = useState("");
  const [encryptKey, setEncryptKey] = useState("");

  const docs = isDingtalk
    ? "钉钉开放平台创建企业内部应用,机器人能力 + Stream 模式,从「凭证与基础信息」复制 Client ID / Secret。"
    : "飞书开放平台创建自建应用,机器人 + im.message.receive_v1 长连接事件订阅。";

  const handleSave = useCallback(() => {
    const extra: Record<string, string> = {};
    if (!isDingtalk) {
      if (verificationToken) {extra.verificationToken = verificationToken;}
      if (encryptKey) {extra.encryptKey = encryptKey;}
    }
    onSave(idValue, secretValue, extra);
  }, [isDingtalk, idValue, secretValue, verificationToken, encryptKey, onSave]);

  return (
    <PdrawSection
      title="凭证"
      sub="凭据仅保存在本机,不会上传云端。"
      action={
        <a
          className="chan-docs-link"
          href="#"
          onClick={(e) => e.preventDefault()}
        >
          接入文档 ↗
        </a>
      }
    >
      <p className="chan-cred-note">{docs}</p>
      <div className="chan-cred-fields">
      <FormRow label={isDingtalk ? "Client ID(原 AppKey)" : "App ID"}>
        <input
          className="input chan-cred-id"
          placeholder={isDingtalk ? "填写开发者控制台的 Client ID" : "cli_xxxxxxxxx"}
          spellCheck={false}
          value={idValue}
          onChange={(e) => setIdValue(e.target.value)}
        />
      </FormRow>
      <FormRow label={isDingtalk ? "Client Secret(原 AppSecret)" : "App Secret"}>
        <input
          className="input chan-cred-secret"
          type="password"
          placeholder="••••••••••••"
          spellCheck={false}
          value={secretValue}
          onChange={(e) => setSecretValue(e.target.value)}
        />
      </FormRow>
      {!isDingtalk && (
        <>
          <FormRow label="Verification Token(可选)">
            <input
              className="input chan-cred-vtoken"
              placeholder="事件订阅校验 token"
              spellCheck={false}
              value={verificationToken}
              onChange={(e) => setVerificationToken(e.target.value)}
            />
          </FormRow>
          <FormRow label="Encrypt Key(可选)">
            <input
              className="input chan-cred-ekey"
              type="password"
              placeholder="事件加密 key"
              spellCheck={false}
              value={encryptKey}
              onChange={(e) => setEncryptKey(e.target.value)}
            />
          </FormRow>
        </>
      )}
      </div>
      <div className="chan-cred-foot">
        {st.hasCredentials && (
          <span className="chip chip-success">
            <span className="chip-dot" />已配置
          </span>
        )}
        <button className="btn btn-sm btn-primary chan-cred-save" type="button" onClick={handleSave}>
          保存凭证
        </button>
      </div>
    </PdrawSection>
  );
}

// ─── ChannelSettingsBody ──────────────────────────────────────────────────────

interface ChannelSettingsBodyProps {
  channel: ChanDef;
  st: ChanState;
  busy: boolean;
  onClose: () => void;
  onToggleEnabled: (enabled: boolean) => void;
  onSaveCredentials: (idValue: string, secretValue: string, extra: Record<string, string>) => void;
  onApprovePairing: (entry: ImShellPendingEntry) => void;
  onRejectPairing: (entry: ImShellPendingEntry) => void;
  onRevokePairing: (pairing: ImShellPairing) => void;
}

function ChannelSettingsBody({
  channel,
  st,
  busy,
  onClose,
  onToggleEnabled,
  onSaveCredentials,
  onApprovePairing,
  onRejectPairing,
  onRevokePairing,
}: ChannelSettingsBodyProps) {
  const statusDot =
    st.status === "ok" ? "is-ok" : st.status === "pending" ? "is-warn" : "";
  const statusLabel =
    st.status === "ok" ? "已关联" : st.status === "pending" ? "待确认" : "未关联";
  const pairingOpen = st.pending > 0 || st.pairedEntries.length > 0;

  return (
    <div className="chan-settings">
      <header className="pdraw-h chan-settings-h">
        <div
          className={channelMarkClass("pdraw-h-mark chan-settings-mark", channel)}
          style={{ background: channel.bg }}
        >
          {channel.mark}
        </div>
        <div className="pdraw-h-text">
          <div className="pdraw-h-name">
            {channel.name}
            <span className="set2-auth-tag meta-mono">{channel.sub}</span>
          </div>
          <div className="pdraw-h-sub meta-mono">
            {statusDot ? <span className={"chip-dot " + statusDot} /> : null}
            {statusLabel} · {st.account}
          </div>
        </div>
        <button
          className="btn-icon"
          type="button"
          onClick={onClose}
          title="关闭(Esc)"
          aria-label="关闭"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
          >
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </header>

      <div className="pdraw-body">
        <section className="pdraw-section chan-enable-section">
          <div className="chan-enable-row">
            <div className="chan-enable-copy">
              <h4 className="pdraw-section-t">启用渠道</h4>
              <p className="pdraw-section-s">
                启用后,已配对发送者的消息会驱动上方绑定的智能体。
              </p>
            </div>
            <label className="chan-enable-toggle">
              <input
                type="checkbox"
                className="chan-enable-checkbox"
                checked={st.enabled}
                disabled={busy}
                onChange={(e) => onToggleEnabled(e.target.checked)}
              />
              <span className="chan-enable-label">
                {st.enabled ? "已启用" : "已停用"}
              </span>
            </label>
          </div>
        </section>

        {/* Credential section — QR for wechat, form for others */}
        {channel.connectKind === "wechat-qr" ? (
          <PdrawSection
            title="登录账号"
            sub="在手机微信中扫码登录,登录后给个人号发送一条消息完成配对。"
          >
            <WechatQrBlock />
          </PdrawSection>
        ) : (
          <CredentialForm ch={channel} st={st} onSave={onSaveCredentials} />
        )}

        <PdrawSection title="配对统计" sub="本机配对数据。">
          <div className="chan-stats-grid">
            <div className="chan-stat">
              <span className="chan-stat-l meta-mono">用户</span>
              <span className="chan-stat-v">{st.users}</span>
            </div>
            <div className="chan-stat">
              <span className="chan-stat-l meta-mono">群聊</span>
              <span
                className={
                  "chan-stat-v" + (channel.id === "weixin" ? " is-muted" : "")
                }
              >
                {channel.id === "weixin" ? "不支持" : st.groups}
              </span>
            </div>
            <div className="chan-stat">
              <span className="chan-stat-l meta-mono">待处理</span>
              <span className="chan-stat-v">{st.pending}</span>
            </div>
          </div>
        </PdrawSection>

        <PdrawSection
          title="配对管理"
          sub="逐条批准或拒绝;批准前须先绑定处理智能体。"
          collapsible
          defaultExpanded={pairingOpen}
        >
          <PairingRows
            pending={st.pendingEntries}
            paired={st.pairedEntries}
            boundAgent={st.agent}
            busy={busy}
            onApprove={onApprovePairing}
            onReject={onRejectPairing}
            onRevoke={onRevokePairing}
          />
        </PdrawSection>
      </div>
    </div>
  );
}

// ─── PageChannels ─────────────────────────────────────────────────────────────

export type ChannelsPageTab = "channels" | "pairings";

interface PageChannelsProps {
  onNav: (id: NavId | "settings") => void;
  /** Opens the pairings tab (e.g. legacy #pairings hash redirect). */
  initialTab?: ChannelsPageTab;
}

export function PageChannels({ onNav: _onNav, initialTab = "channels" }: PageChannelsProps) {
  const [pageTab, setPageTab] = useState<ChannelsPageTab>(initialTab);
  const apiClient = useApiClient();
  const { agents, bootstrapped } = useBootstrap();

  const [state, setState] = useState<ChanStateMap>(() => {
    const init: ChanStateMap = {};
    for (const def of CHAN_DEFS) {init[def.id] = emptyChanState();}
    return init;
  });
  const [pickerOpen, setPickerOpen] = useState<ChanDef | null>(null);
  const [settingsOpen, setSettingsOpen] = useState<ChanDef | null>(null);
  const [weixinBindOpen, setWeixinBindOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const triggerRefs = useRef<Map<string, HTMLButtonElement | null>>(new Map());
  const pickerTriggerRef = useRef<HTMLElement | null>(null);
  const settingsTriggerRef = useRef<HTMLElement | null>(null);
  const weixinBindTriggerRef = useRef<HTMLElement | null>(null);
  const weixinDef = CHAN_DEFS.find((c) => c.id === "weixin")!;

  useEffect(() => {
    setPageTab(initialTab);
  }, [initialTab]);

  const chanAgents: ChanAgent[] = agents.map((a) => ({
    id: a.id,
    name: a.name,
    mark: a.name.charAt(0).toUpperCase(),
    desc: a.description ?? "",
  }));

  /**
   * Load all live sources and re-assemble the per-card state. Returns the
   * assembled map so callers can both set state and reuse the fresh data.
   */
  const reload = useCallback(async (): Promise<{
    map: ChanStateMap;
    httpError: string | null;
  }> => {
    // Shell probes (config / credential presence / profile-local pairings) go
    // through the Tauri invoke bridge and do NOT need the HTTP apiClient. Run
    // them unconditionally so credential management stays a pure shell concern —
    // saving a credential and seeing it reflected must work even when the Python
    // backend HTTP client is not (yet) available. Decouples failure domains so a
    // missing/failed HTTP plane never hides shell-driven card state (WR-04).
    const [config, feishuCreds, dingtalkCreds, shellPairings] = await Promise.all([
      imShell.getConfig(),
      imShell.feishu.hasCredentials(),
      imShell.dingtalk.hasCredentials(),
      imShell.pairing.list(),
    ]);
    // Live channel phase comes from the Python backend im_host over HTTP. This is
    // BEST-EFFORT: a missing/failed HTTP plane surfaces a non-fatal error banner
    // but must NEVER discard the shell-derived card state (credential presence,
    // enable, agent binding). Degrade to empty channels and keep going so the
    // 已配置 chip and config still render off the shell facts.
    let channels: Partial<Record<ChannelId, ChannelStatus>> = {};
    let httpError: string | null = null;
    if (apiClient) {
      try {
        const [status] = await Promise.all([
          imApi.getStatus(apiClient),
          imApi.listPairings(apiClient),
        ]);
        channels = status.channels;
      } catch (err) {
        httpError = err instanceof Error ? err.message : "加载实时渠道状态失败";
      }
    }
    return {
      map: assembleStates(
        channels,
        config,
        { feishu: feishuCreds, dingtalk: dingtalkCreds },
        shellPairings,
      ),
      httpError,
    };
  }, [apiClient]);

  useEffect(() => {
    // Load on mount UNCONDITIONALLY. Do NOT gate on apiClient OR bootstrapped —
    // shell-driven card state (credentials/config/pairings) goes through Tauri
    // invoke and needs neither the HTTP plane nor the runtime bootstrap (which
    // only provides the agents list for the picker). Gating here was the bug: when
    // the backend was unreachable, bootstrapped stayed false and the page never
    // loaded credential presence, so a saved credential showed no 已配置. HTTP
    // status is best-effort inside reload(); re-runs when apiClient/agents arrive
    // (deps). setError reflects only the (non-fatal) HTTP error; shell state is
    // always committed.
    let mounted = true;
    reload()
      .then(({ map, httpError }) => {
        if (mounted) {
          setState(map);
          setError(httpError);
        }
      })
      .catch((err: unknown) => {
        if (mounted) {
          setError(err instanceof Error ? err.message : "加载渠道状态失败");
        }
      });
    return () => {
      mounted = false;
    };
  }, [apiClient, agents, bootstrapped, reload]);

  /** Re-run the live load and commit it to state, surfacing failures inline. */
  const refresh = useCallback(async () => {
    setBusy(true);
    try {
      const { map, httpError } = await reload();
      setState(map);
      setError(httpError);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载渠道状态失败");
    } finally {
      setBusy(false);
    }
  }, [reload]);

  const handleSaveCredentials = useCallback(
    async (channel: ChannelId, idValue: string, secretValue: string, extra: Record<string, string>) => {
      setBusy(true);
      setError(null);
      try {
        if (channel === "feishu") {
          await imShell.feishu.set({
            appId: idValue,
            appSecret: secretValue,
            ...(extra.verificationToken ? { verificationToken: extra.verificationToken } : {}),
            ...(extra.encryptKey ? { encryptKey: extra.encryptKey } : {}),
          });
        } else if (channel === "dingtalk") {
          await imShell.dingtalk.set({ clientId: idValue, clientSecret: secretValue });
        }
        await refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "保存凭证失败");
      } finally {
        setBusy(false);
      }
    },
    [refresh],
  );

  const handlePickAgent = useCallback(
    async (channel: ChannelId, agentId: string) => {
      setBusy(true);
      setError(null);
      try {
        const current = state[channel];
        await imShell.setChannelConfig(channel, {
          enabled: current?.enabled ?? false,
          options: { agentId },
        });
        await refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "保存智能体绑定失败");
      } finally {
        setBusy(false);
      }
    },
    [state, refresh],
  );

  const handleToggleEnabled = useCallback(
    async (channel: ChannelId, enabled: boolean) => {
      setBusy(true);
      setError(null);
      try {
        const current = state[channel];
        const options: Record<string, unknown> = {};
        if (current?.agent) {options.agentId = current.agent;}
        await imShell.setChannelConfig(channel, { enabled, options });
        await refresh();
      } catch (err) {
        // im_set_channel_config currently lacks a "dingtalk" arm — surface the
        // raw shell error honestly rather than hiding it (Plan 02 caveat).
        setError(err instanceof Error ? err.message : "更新渠道开关失败");
      } finally {
        setBusy(false);
      }
    },
    [state, refresh],
  );

  const handleApprovePairing = useCallback(
    async (channel: ChannelId, entry: ImShellPendingEntry) => {
      // D-05: a pairing must bind exactly one agent. Block approval (and never
      // call commit) when no agent is bound — the UI introduces no auto-approve.
      const agentId = state[channel]?.agent;
      if (!agentId) {
        setError("请先为该渠道绑定处理智能体,然后才能批准配对。");
        return;
      }
      setBusy(true);
      setError(null);
      try {
        // D-06: derive a stable conversation id per channel + peer.
        const conversationId = `im:${channel}:${entry.peer.id}`;
        await imShell.pairing.commit({ code: entry.code, agentId, conversationId });
        await refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "批准配对失败");
      } finally {
        setBusy(false);
      }
    },
    [state, refresh],
  );

  const handleRejectPairing = useCallback(
    async (entry: ImShellPendingEntry) => {
      setBusy(true);
      setError(null);
      try {
        await imShell.pairing.pendingDelete(entry.code);
        await refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "拒绝配对失败");
      } finally {
        setBusy(false);
      }
    },
    [refresh],
  );

  const handleRevokePairing = useCallback(
    async (pairing: ImShellPairing) => {
      setBusy(true);
      setError(null);
      try {
        await imShell.pairing.delete(pairing.id);
        await refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "撤销配对失败");
      } finally {
        setBusy(false);
      }
    },
    [refresh],
  );

  return (
    <div className={"chan-page" + (pageTab === "pairings" ? " chan-page-tab-pairings" : "")}>
      <div className="page-header conn-header chan-page-header">
        <div>
          <h1 className="page-title">消息渠道</h1>
          <p className="page-sub">
            把企业 IM 接入 Vulture,让用户在熟悉的群聊中和你的智能体协作。所有凭证都只保留在本机。
          </p>
        </div>
      </div>

      <div className="conn-tabs chan-page-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          className={"conn-tab" + (pageTab === "channels" ? " is-active" : "")}
          aria-selected={pageTab === "channels"}
          onClick={() => setPageTab("channels")}
        >
          渠道配置
        </button>
        <button
          type="button"
          role="tab"
          className={"conn-tab" + (pageTab === "pairings" ? " is-active" : "")}
          aria-selected={pageTab === "pairings"}
          onClick={() => setPageTab("pairings")}
        >
          配对授权
        </button>
      </div>

      {pageTab === "pairings" ? (
        <PagePairings onNav={_onNav} embedded />
      ) : (
        <>
      {error && (
        <div className="conn-error chan-error" role="alert">
          {error}
        </div>
      )}

      <div className="conn-grid chan-grid">
        {CHAN_DEFS.map((ch) => (
          <ChanCard
            key={ch.id}
            ch={ch}
            st={state[ch.id]}
            chanAgents={chanAgents}
            triggerRef={(el) => {
              triggerRefs.current.set(ch.id, el);
            }}
            onOpenPicker={() => {
              pickerTriggerRef.current = triggerRefs.current.get(ch.id) ?? null;
              setPickerOpen(ch);
            }}
            onOpenSettings={() => {
              settingsTriggerRef.current = triggerRefs.current.get(ch.id) ?? null;
              setSettingsOpen(ch);
            }}
            onOpenWeixinBind={() => {
              weixinBindTriggerRef.current =
                triggerRefs.current.get("weixin") ?? null;
              setWeixinBindOpen(true);
            }}
          />
        ))}
      </div>

      <Modal
        open={weixinBindOpen}
        size="default"
        triggerRef={weixinBindTriggerRef as RefObject<HTMLElement>}
        onClose={() => setWeixinBindOpen(false)}
      >
        <ChanWeixinBindModal
          channel={weixinDef}
          onClose={() => setWeixinBindOpen(false)}
        />
      </Modal>

      <Modal
        open={pickerOpen !== null}
        size="default"
        triggerRef={pickerTriggerRef as RefObject<HTMLElement>}
        onClose={() => setPickerOpen(null)}
      >
        {pickerOpen && (
          <ChanAgentPickerModal
            channel={pickerOpen}
            st={state[pickerOpen.id]}
            agents={chanAgents}
            busy={busy}
            onClose={() => setPickerOpen(null)}
            onPick={(agentId) => {
              void handlePickAgent(pickerOpen.id, agentId);
              setPickerOpen(null);
            }}
          />
        )}
      </Modal>

      <Modal
        open={settingsOpen !== null}
        size="large"
        triggerRef={settingsTriggerRef as RefObject<HTMLElement>}
        onClose={() => setSettingsOpen(null)}
      >
        {settingsOpen && (
          <ChannelSettingsBody
            channel={settingsOpen}
            st={state[settingsOpen.id]}
            busy={busy}
            onClose={() => setSettingsOpen(null)}
            onToggleEnabled={(enabled) => handleToggleEnabled(settingsOpen.id, enabled)}
            onSaveCredentials={(idValue, secretValue, extra) =>
              handleSaveCredentials(settingsOpen.id, idValue, secretValue, extra)
            }
            onApprovePairing={(entry) => handleApprovePairing(settingsOpen.id, entry)}
            onRejectPairing={(entry) => handleRejectPairing(entry)}
            onRevokePairing={(pairing) => handleRevokePairing(pairing)}
          />
        )}
      </Modal>
        </>
      )}
    </div>
  );
}
