/**
 * PagePairings — Pairing Authorization page.
 * Ported from .design-handoff/project/shared/pages-rest.jsx PagePairings.
 *
 * Design constraints:
 *   - page-header (配对授权)
 *   - .conn-summary (待审核/已授权/24h stats)
 *   - .conn-tabs (all + per-channel filter)
 *   - .pair-wrap > two .pair-section (待审核 / 已授权)
 *   - Each section: .set2-list of .set2-row.pair-row
 *       grid: 32px 1fr auto auto — PairChannelGlyph + name+meta + agent chip + actions
 *   - Empty state: .pair-empty (pair-empty-t + pair-empty-s)
 *   - Static demo data; real wiring in S11.
 *
 * pairings.css adds pair-specific rules;
 * conn-class and set2-class already loaded from connections.css.
 */

import { useEffect, useState } from "react";
import type { NavId } from "../shell/Sidebar";
import { imApi } from "../api/im";
import type { Pairing, PendingPairing } from "../api/im";
import { useApiClient, useBootstrap } from "../runtime/RuntimeProvider";

// ─── Types ────────────────────────────────────────────────────────────────────

interface PairEntry {
  id: string;
  name: string;
  handle: string;
  from: string;
  via: string;
  ago?: string;   // pending only
  since?: string; // granted only
  agent: string;
}

interface ChanDef {
  id: string;
  name: string;
  mark: React.ReactNode;
  bg: string;
}

// ─── Data ─────────────────────────────────────────────────────────────────────

// Shared channel definitions for glyph rendering and tab generation.
// IDs match real ChannelIdSchema: z.enum(["telegram","feishu","weixin"]).
// Marks are inline SVG; bg uses CSS oklch tokens (no hardcoded hex).
const PAIRINGS_CHAN_DEFS: ChanDef[] = [
  {
    id: "telegram",
    name: "Telegram",
    mark: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="#229ED9">
        <path d="M20.6 3.7L2.3 10.6c-1.2.5-1.2 1.2-.2 1.5l4.6 1.4 1.8 5.5c.2.6.5.8.9.8.4 0 .6-.2 1-.5l2.4-2.3 4.7 3.5c.9.5 1.5.2 1.7-.8l3-14.1c.3-1.3-.5-1.9-1.6-1.4z" />
      </svg>
    ),
    bg: "oklch(0.96 0.03 220)",
  },
  {
    id: "feishu",
    name: "飞书",
    mark: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="#3370FF">
        <path d="M3 12l9-7 9 7-2 2-7-5.5L5 14l-2-2zM3 17l9-5 9 5-2 2-7-3.9L5 19l-2-2z" />
      </svg>
    ),
    bg: "oklch(0.96 0.03 260)",
  },
  {
    id: "weixin",
    name: "微信",
    mark: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="#07C160">
        <path d="M9 4C5 4 2 6.6 2 10c0 1.7.8 3.3 2.2 4.4L3 17l3-1.5c.7.2 1.5.3 2.3.3-.2-.6-.3-1.1-.3-1.7 0-3.3 3.3-6 7.5-6 .3 0 .6 0 .9.1C15.7 5.7 12.6 4 9 4zM6.5 7.5a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm5 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm4 4c-3.6 0-6.5 2.4-6.5 5.3 0 1.6.9 3 2.3 4l-.5 2 2.5-1.4c.7.2 1.4.3 2.2.3 3.6 0 6.5-2.4 6.5-5.3 0-2.9-2.9-5.3-6.5-5.3zM13 13.5a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6zm5 0a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6z" />
      </svg>
    ),
    bg: "oklch(0.97 0.04 145)",
  },
];

// PAIR_AGENTS removed: agent chip labels now come from useBootstrap().agents (real names).
// Demo data below uses agent strings that match demo-only display; live data uses agentNameMap.

const PAIR_PENDING: PairEntry[] = [
  {
    id: "p1",
    name: "陈雨桐",
    handle: "@chenyt",
    from: "telegram",
    via: "Telegram 私聊",
    ago: "3 分钟前",
    agent: "",
  },
  {
    id: "p2",
    name: "研发-发布群",
    handle: "群聊 · 24 人",
    from: "feishu",
    via: "飞书 · @机器人",
    ago: "14 分钟前",
    agent: "",
  },
];

const PAIR_GRANTED: PairEntry[] = [
  {
    id: "g1",
    name: "林柯",
    handle: "lin@vulture.dev",
    from: "telegram",
    via: "Telegram 私聊",
    since: "14 天前",
    agent: "rs",
  },
  {
    id: "g2",
    name: "运营周会",
    handle: "群聊 · 8 人",
    from: "telegram",
    via: "Telegram 群聊",
    since: "9 天前",
    agent: "rc",
  },
  {
    id: "g3",
    name: "Tomás Ruiz",
    handle: "tomas@vulture.dev",
    from: "weixin",
    via: "微信私聊",
    since: "6 天前",
    agent: "ds",
  },
  {
    id: "g4",
    name: "客服日报",
    handle: "群聊 · 15 人",
    from: "feishu",
    via: "飞书群 · 命令触发",
    since: "2 天前",
    agent: "rc",
  },
];

// ─── PairChannelGlyph ─────────────────────────────────────────────────────────

interface PairChannelGlyphProps {
  from: string;
}

function PairChannelGlyph({ from }: PairChannelGlyphProps) {
  const ch = PAIRINGS_CHAN_DEFS.find((c) => c.id === from);
  if (!ch) {return null;}
  return (
    <span className="pair-row-ch" style={{ background: ch.bg }}>
      {ch.mark}
    </span>
  );
}

// ─── PairEmpty ────────────────────────────────────────────────────────────────

interface PairEmptyProps {
  title: string;
  sub: string;
  embedded?: boolean;
}

function PairEmpty({ title, sub, embedded = false }: PairEmptyProps) {
  return (
    <div className={"pair-empty" + (embedded ? " pair-empty-embedded" : "")}>
      <div className="pair-empty-t">{title}</div>
      <div className="pair-empty-s">{sub}</div>
    </div>
  );
}

// ─── PagePairings ─────────────────────────────────────────────────────────────

type ScopeId = "all" | string;

interface PagePairingsProps {
  onNav: (id: NavId | "settings") => void;
  /** When true, omit the standalone page header (embedded in PageChannels tab). */
  embedded?: boolean;
}

/** Format a Unix ms timestamp into a relative "N 天前" string. */
function relativeTime(ms: number): string {
  const diff = Date.now() - ms;
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) {return "刚刚";}
  if (minutes < 60) {return `${minutes} 分钟前`;}
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {return `${hours} 小时前`;}
  const days = Math.floor(hours / 24);
  return `${days} 天前`;
}

function pairingToEntry(p: Pairing): PairEntry {
  const chanName = PAIRINGS_CHAN_DEFS.find((c) => c.id === p.channelId)?.name ?? p.channelId;
  return {
    id: p.id,
    name: p.peer.displayName ?? p.peer.id,
    handle: p.peer.id,
    from: p.channelId,
    via: p.peer.kind === "group" ? `${chanName} 群聊` : `${chanName} 私聊`,
    since: relativeTime(p.createdAt),
    agent: p.agentId,
  };
}

function pendingToEntry(p: PendingPairing): PairEntry {
  const chanName = PAIRINGS_CHAN_DEFS.find((c) => c.id === p.channelId)?.name ?? p.channelId;
  return {
    id: p.code,
    name: p.peer.displayName ?? p.peer.id,
    handle: p.peer.id,
    from: p.channelId,
    via: p.peer.kind === "group" ? `${chanName} 群聊` : `${chanName} 私聊`,
    ago: relativeTime(p.createdAt),
    agent: "",
  };
}

export function PagePairings({ onNav: _onNav, embedded = false }: PagePairingsProps) {
  const apiClient = useApiClient();
  const { agents, bootstrapped } = useBootstrap();
  const [scope, setScope] = useState<ScopeId>("all");
  const [q, setQ]         = useState("");
  const [liveGranted, setLiveGranted] = useState<PairEntry[] | null>(null);
  const [livePendingData, setLivePendingData] = useState<PairEntry[] | null>(null);

  useEffect(() => {
    if (!apiClient || !bootstrapped) {return;}
    let cancelled = false;
    imApi.listPairings(apiClient).then((res) => {
      if (cancelled) {return;}
      setLiveGranted(res.paired.map(pairingToEntry));
      setLivePendingData(res.pending.map(pendingToEntry));
    }).catch((err) => {
      if (!cancelled) {
        console.error("[PagePairings] failed to load pairings:", err);
      }
    });
    return () => { cancelled = true; };
  }, [apiClient, bootstrapped]);

  const allGranted = liveGranted ?? PAIR_GRANTED;
  const allPending = livePendingData ?? PAIR_PENDING;

  // Map agentId → display name from bootstrap agents.
  const agentNameMap = new Map(agents.map((a) => [a.id, a.name]));

  const matchQ = (x: PairEntry) =>
    !q || x.name.includes(q) || x.handle.includes(q);

  const pending = allPending.filter(matchQ);
  const granted = allGranted.filter(matchQ).filter(
    (g) => scope === "all" || g.from === scope,
  );

  const scopeTabs: [string, string, number][] = [
    ["all", "全部", allGranted.length],
    ...PAIRINGS_CHAN_DEFS.map(
      (c) =>
        [
          c.id,
          c.name,
          allGranted.filter((g) => g.from === c.id).length,
        ] as [string, string, number],
    ),
  ];

  const searchField = (
    <div className="conn-search">
      <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
        <circle cx="7" cy="7" r="4.5" />
        <path d="M11 11l3 3" />
      </svg>
      <input
        className="conn-search-in"
        placeholder="搜索用户或群聊…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {q && (
        <button
          className="conn-search-clr"
          onClick={() => setQ("")}
          aria-label="清除"
          type="button"
        >
          ×
        </button>
      )}
    </div>
  );

  const scopeFilters = (
    <div className="conn-tabs" role="tablist" aria-label="按渠道筛选">
      {scopeTabs.map(([id, label, n]) => (
        <button
          key={id}
          role="tab"
          type="button"
          className={"conn-tab" + (scope === id ? " is-active" : "")}
          aria-selected={scope === id}
          onClick={() => setScope(id)}
        >
          {label}
          <span className="conn-tab-n">{n}</span>
        </button>
      ))}
    </div>
  );

  const pairBody = (
    <div className={"pair-wrap" + (embedded ? " chan-pairings-body" : "")}>
        {/* ─── Pending section ─── */}
        <section className="pair-section">
          <header className="pair-section-h">
            <h2 className="pair-h">
              待审核
              {embedded && (
                <span className={"pair-h-count" + (allPending.length > 0 ? " pair-h-count-warn" : "")}>
                  {allPending.length}
                </span>
              )}
            </h2>
            <span className="meta-mono pair-h-meta">仅 24 小时内有效</span>
          </header>
          {pending.length === 0 ? (
            <PairEmpty
              embedded={embedded}
              title="没有待审核请求"
              sub="当用户尝试与你的智能体互动时,配对请求会出现在这里。"
            />
          ) : (
            <div className="set2-list">
              {pending.map((p) => {
                const agentName = p.agent ? (agentNameMap.get(p.agent) ?? p.agent) : null;
                return (
                  <div key={p.id} className="set2-row pair-row">
                    <PairChannelGlyph from={p.from} />
                    <div>
                      <div className="set2-row-name">{p.name}</div>
                      <div className="set2-row-meta meta-mono">
                        {p.handle} · {p.via} · {p.ago}
                      </div>
                    </div>
                    {agentName && (
                      <span className="chip">
                        → {agentName}
                      </span>
                    )}
                    <div className="pair-actions">
                      <button className="btn btn-sm" type="button">拒绝</button>
                      <button className="btn btn-primary btn-sm" type="button">通过</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* ─── Granted section ─── */}
        <section className="pair-section">
          <header className="pair-section-h">
            <h2 className="pair-h">
              已授权
              {embedded && <span className="pair-h-count">{granted.length}</span>}
            </h2>
            <span className="meta-mono pair-h-meta">
              {embedded ? (scope === "all" ? "全部渠道" : PAIRINGS_CHAN_DEFS.find((c) => c.id === scope)?.name ?? scope) : `${granted.length} 项`}
            </span>
          </header>
          {granted.length === 0 ? (
            <PairEmpty
              embedded={embedded}
              title="没有匹配的授权"
              sub="尝试切换渠道或清空搜索。"
            />
          ) : (
            <div className="set2-list">
              {granted.map((g) => {
                const agentName = agentNameMap.get(g.agent) ?? g.agent;
                return (
                  <div key={g.id} className="set2-row pair-row">
                    <PairChannelGlyph from={g.from} />
                    <div>
                      <div className="set2-row-name">{g.name}</div>
                      <div className="set2-row-meta meta-mono">
                        {g.handle} · {g.via} · 授权于 {g.since}
                      </div>
                    </div>
                    <span className="chip">
                      {agentName}
                    </span>
                    <div className="pair-actions">
                      <button className="btn btn-sm" type="button">撤销</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
  );

  return (
    <>
      {!embedded && (
        <div className="page-header conn-header">
          <div>
            <h1 className="page-title">配对授权</h1>
            <p className="page-sub">
              管理谁可以通过 IM 渠道与你的智能体互动,以及触发或审批敏感操作。
            </p>
          </div>
        </div>
      )}

      {embedded ? (
        <div className="chan-pairings-panel">
          {pairBody}
        </div>
      ) : (
        <>
          <div className="conn-summary">
            <div className="conn-stat">
              <div className="conn-stat-num conn-stat-warn">{allPending.length}</div>
              <div className="conn-stat-l">待审核</div>
            </div>
            <div className="conn-stat-sep" />
            <div className="conn-stat">
              <div className="conn-stat-num">{allGranted.length}</div>
              <div className="conn-stat-l">已授权</div>
            </div>
            <div className="conn-stat-sep" />
            <div className="conn-stat">
              <div className="conn-stat-num conn-stat-mute">24h</div>
              <div className="conn-stat-l">请求有效期</div>
            </div>
            <div style={{ flex: 1 }} />
            {searchField}
          </div>
          {scopeFilters}
          {pairBody}
        </>
      )}
    </>
  );
}
