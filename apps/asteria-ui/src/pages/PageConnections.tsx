/**
 * PageConnections — Connections page.
 * Ported from .design-handoff/project/shared/pages-rest.jsx PageConnections.
 *
 * Design constraints:
 *   - summary bar (3 stats + separator + search)
 *   - category tabs
 *   - card grid (ConnCard) + .conn-card-add
 *   - ConnDrawer = right-side .pdraw slide-in (Path A: inside content area,
 *     position:absolute within .content — matches design baseline)
 *   - Static demo data; real wiring in S11.
 */

import { useState } from "react";
import type { NavId } from "../shell/Sidebar";

// ─── Data ────────────────────────────────────────────────────────────────────

type ConnStatus = "ok" | "pending" | "off";

interface ConnEntry {
  id: string;
  cat: "dev" | "comm" | "docs" | "design";
  name: string;
  mark: string;
  tint: string;
  hue: string;
  desc: string;
  status: ConnStatus;
  account?: string;
  usage?: string;
  scopes: string[];
}

const CONN_DATA: ConnEntry[] = [
  {
    id: "github",
    cat: "dev",
    name: "GitHub",
    mark: "GH",
    tint: "oklch(0.5 0.02 270 / 0.16)",
    hue: "oklch(0.45 0.02 270)",
    desc: "读 issue / PR / 文件树,创建评论与提交。",
    status: "ok",
    account: "lin@vulture.dev",
    usage: "本月 4,212 次",
    scopes: ["repo", "issue", "pr"],
  },
  {
    id: "linear",
    cat: "dev",
    name: "Linear",
    mark: "LN",
    tint: "oklch(0.62 0.16 268 / 0.18)",
    hue: "oklch(0.55 0.18 268)",
    desc: "查 issue、写评论、移动状态。",
    status: "ok",
    account: "lin · vulture",
    usage: "本月 318 次",
    scopes: ["issue.read", "issue.write"],
  },
  {
    id: "slack",
    cat: "comm",
    name: "Slack",
    mark: "SL",
    tint: "oklch(0.78 0.13 305 / 0.20)",
    hue: "oklch(0.62 0.18 305)",
    desc: "只读消息 + 发到 #release 频道。",
    status: "pending",
    account: "需要管理员补全权限",
    scopes: ["channels.read", "chat.write:#release"],
  },
  {
    id: "gmail",
    cat: "comm",
    name: "Gmail",
    mark: "GM",
    tint: "oklch(0.78 0.14 25 / 0.20)",
    hue: "oklch(0.65 0.20 25)",
    desc: "收件箱搜索与起草草稿。",
    status: "off",
    scopes: ["mail.readonly", "compose"],
  },
  {
    id: "notion",
    cat: "docs",
    name: "Notion",
    mark: "NT",
    tint: "oklch(0.5 0.01 95 / 0.18)",
    hue: "oklch(0.4 0.01 95)",
    desc: "读 wiki 与项目页。",
    status: "off",
    scopes: ["wiki.read"],
  },
  {
    id: "gdrive",
    cat: "docs",
    name: "Google Drive",
    mark: "GD",
    tint: "oklch(0.78 0.13 145 / 0.20)",
    hue: "oklch(0.6 0.16 145)",
    desc: "读文档与表格,搜索整盘。",
    status: "off",
    scopes: ["drive.readonly"],
  },
  {
    id: "figma",
    cat: "design",
    name: "Figma",
    mark: "FG",
    tint: "oklch(0.78 0.16 25 / 0.20)",
    hue: "oklch(0.62 0.20 25)",
    desc: "读取文件、组件与评论。",
    status: "ok",
    account: "lin@vulture.dev",
    usage: "本月 87 次",
    scopes: ["file_read", "comment"],
  },
  {
    id: "sentry",
    cat: "dev",
    name: "Sentry",
    mark: "ST",
    tint: "oklch(0.62 0.18 290 / 0.18)",
    hue: "oklch(0.55 0.20 290)",
    desc: "查最近的 issue 与 trace。",
    status: "off",
    scopes: ["issue.read"],
  },
];

const CONN_CATS = [
  { id: "all",    label: "全部" },
  { id: "dev",    label: "开发" },
  { id: "comm",   label: "沟通" },
  { id: "docs",   label: "文档" },
  { id: "design", label: "设计" },
] as const;

type CatId = "all" | ConnEntry["cat"];

// ─── ConnCard ─────────────────────────────────────────────────────────────────

interface ConnCardProps {
  conn: ConnEntry;
  onOpen: () => void;
}

function ConnCard({ conn, onOpen }: ConnCardProps) {
  return (
    <button
      type="button"
      className={"conn-card status-" + conn.status}
      onClick={onOpen}
    >
      <div className="conn-card-top">
        <div
          className="conn-card-mark"
          style={{ background: conn.tint, color: conn.hue }}
        >
          {conn.mark}
        </div>
        {conn.status === "ok"      && <span className="chip chip-success"><span className="chip-dot" />已连接</span>}
        {conn.status === "pending" && <span className="chip chip-warning"><span className="chip-dot" />待确认</span>}
        {conn.status === "off"     && <span className="chip conn-chip-off">未连接</span>}
      </div>
      <div className="conn-card-name">{conn.name}</div>
      <div className="conn-card-desc">{conn.desc}</div>
      <div className="conn-card-foot">
        {conn.status === "ok"
          ? (
            <>
              <span className="conn-card-acct meta-mono">{conn.account}</span>
              <span className="conn-card-use meta-mono">{conn.usage}</span>
            </>
          )
          : <span className="conn-card-acct meta-mono">{conn.scopes.length} 项权限 · OAuth</span>
        }
      </div>
    </button>
  );
}

// ─── PdrawSection ─────────────────────────────────────────────────────────────

interface PdrawSectionProps {
  title: string;
  sub?: string;
  children: React.ReactNode;
}

function PdrawSection({ title, sub, children }: PdrawSectionProps) {
  return (
    <section className="pdraw-section">
      <div className="pdraw-section-h">
        <div>
          <h4 className="pdraw-section-title">{title}</h4>
          {sub && <p className="pdraw-section-sub">{sub}</p>}
        </div>
      </div>
      <div className="pdraw-section-body">{children}</div>
    </section>
  );
}

// ─── ConnDrawer ──────────────────────────────────────────────────────────────

interface ConnDrawerProps {
  conn: ConnEntry | null;
  onClose: () => void;
}

function ConnDrawer({ conn, onClose }: ConnDrawerProps) {
  const isOpen = conn !== null;

  return (
    <>
      <div
        className={"pdraw-scrim" + (isOpen ? " is-open" : "")}
        onClick={isOpen ? onClose : undefined}
      />
      <aside
        className={"pdraw" + (isOpen ? " is-open" : "")}
        aria-hidden={!isOpen}
        role="dialog"
        aria-modal={isOpen}
        aria-label={conn ? conn.name + " 连接详情" : undefined}
      >
        {conn && (
          <>
            <header className="pdraw-h">
              <div
                className="pdraw-h-mark"
                style={{ background: conn.tint, color: conn.hue }}
              >
                {conn.mark}
              </div>
              <div className="pdraw-h-text">
                <div className="pdraw-h-name">
                  {conn.name}
                  <span className="set2-auth-tag meta-mono">OAuth</span>
                </div>
                <div className="pdraw-h-sub meta-mono">
                  {conn.status === "ok" && (
                    <><span className="chip-dot is-ok" /> 已连接 · {conn.account}</>
                  )}
                  {conn.status === "pending" && "权限待管理员确认"}
                  {conn.status === "off" && "未连接 · 授权后即可使用"}
                </div>
              </div>
              <button
                className="btn-icon"
                onClick={onClose}
                title="关闭(Esc)"
                type="button"
              >
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </button>
            </header>

            <div className="pdraw-body">
              <PdrawSection
                title="权限"
                sub="授权后 Vulture 仅获取下面这些权限。可随时断开。"
              >
                <ul className="pdraw-scopes">
                  {conn.scopes.map((s) => (
                    <li key={s}>
                      <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M3 8l4 4 6-8" />
                      </svg>
                      <code className="meta-mono" style={{ fontSize: 11.5 }}>{s}</code>
                    </li>
                  ))}
                </ul>
                {conn.status !== "ok" && (
                  <button className="btn btn-primary pdraw-oauth-btn" type="button">
                    {conn.status === "pending"
                      ? "联系管理员补全权限"
                      : "使用 " + conn.name + " 账号登录"}
                  </button>
                )}
                {conn.status === "ok" && (
                  <div className="pdraw-account">
                    <div
                      className="pdraw-account-mark"
                      style={{ background: conn.tint, color: conn.hue }}
                    >
                      {conn.mark}
                    </div>
                    <div>
                      <div className="pdraw-account-name">{conn.account}</div>
                      <div className="pdraw-account-meta meta-mono">已授权 7 天前 · 令牌 90 天后过期</div>
                    </div>
                    <span className="chip chip-success">
                      <span className="chip-dot" />已连接
                    </span>
                  </div>
                )}
              </PdrawSection>

              {conn.status === "ok" && (
                <PdrawSection title="使用情况" sub="基于本月计费周期。">
                  <div className="pdraw-usage">
                    <div className="pdraw-usage-row">
                      <span className="meta-mono pdraw-usage-l">本月调用</span>
                      <span className="pdraw-usage-v">{conn.usage}</span>
                    </div>
                    <div className="pdraw-usage-row">
                      <span className="meta-mono pdraw-usage-l">最近一次</span>
                      <span className="pdraw-usage-v">14 分钟前</span>
                    </div>
                    <div className="pdraw-usage-row">
                      <span className="meta-mono pdraw-usage-l">速率上限</span>
                      <span className="pdraw-usage-v">5,000 / 小时</span>
                    </div>
                  </div>
                </PdrawSection>
              )}

              <PdrawSection title="可用智能体" sub="勾选可以使用这个连接的智能体。">
                <div className="pdraw-models">
                  {["研发协作员", "研究员", "设计批评家"].map((a) => (
                    <label key={a} className="pdraw-model-row">
                      <input type="checkbox" defaultChecked={a !== "设计批评家"} />
                      <span>{a}</span>
                    </label>
                  ))}
                </div>
              </PdrawSection>
            </div>

            <footer className="pdraw-foot">
              {conn.status === "ok" && (
                <button className="btn btn-sm pdraw-danger" type="button">断开连接</button>
              )}
              <div style={{ flex: 1 }} />
              <button className="btn btn-sm" onClick={onClose} type="button">关闭</button>
            </footer>
          </>
        )}
      </aside>
    </>
  );
}

// ─── PageConnections ──────────────────────────────────────────────────────────

interface PageConnectionsProps {
  onNav: (id: NavId | "settings") => void;
}

export function PageConnections({ onNav: _onNav }: PageConnectionsProps) {
  const [cat, setCat] = useState<CatId>("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<ConnEntry | null>(null);

  const list = CONN_DATA.filter(
    (c) =>
      (cat === "all" || c.cat === cat) &&
      (!q ||
        c.name.toLowerCase().includes(q.toLowerCase()) ||
        c.desc.includes(q)),
  );

  const stats = {
    connected: CONN_DATA.filter((c) => c.status === "ok").length,
    pending:   CONN_DATA.filter((c) => c.status === "pending").length,
    available: CONN_DATA.length,
  };

  return (
    <>
      <div className="page-header conn-header">
        <div>
          <h1 className="page-title">连接</h1>
          <p className="page-sub">
            把第三方服务接进 Vulture。授权后,智能体可以代你读写这些工具的数据。
          </p>
        </div>
        <div className="conn-header-r">
          <button className="btn btn-sm" type="button">浏览市场</button>
          <button className="btn btn-primary btn-sm" type="button">
            <svg className="icon icon-sm" viewBox="0 0 24 24">
              <path d="M12 5v14M5 12h14" />
            </svg>
            添加 MCP
          </button>
        </div>
      </div>

      <div className="conn-summary">
        <div className="conn-stat">
          <div className="conn-stat-num">{stats.connected}</div>
          <div className="conn-stat-l">已连接</div>
        </div>
        <div className="conn-stat-sep" />
        <div className="conn-stat">
          <div className="conn-stat-num conn-stat-warn">{stats.pending}</div>
          <div className="conn-stat-l">待确认</div>
        </div>
        <div className="conn-stat-sep" />
        <div className="conn-stat">
          <div className="conn-stat-num conn-stat-mute">{stats.available}</div>
          <div className="conn-stat-l">可用</div>
        </div>
        <div style={{ flex: 1 }} />
        <div className="conn-search">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
            <circle cx="7" cy="7" r="4.5" />
            <path d="M11 11l3 3" />
          </svg>
          <input
            className="conn-search-in"
            placeholder="搜索连接…"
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
      </div>

      <div className="conn-tabs" role="tablist">
        {CONN_CATS.map((c) => {
          const n =
            c.id === "all"
              ? CONN_DATA.length
              : CONN_DATA.filter((x) => x.cat === c.id).length;
          return (
            <button
              key={c.id}
              role="tab"
              type="button"
              className={"conn-tab" + (cat === c.id ? " is-active" : "")}
              aria-selected={cat === c.id}
              onClick={() => setCat(c.id as CatId)}
            >
              {c.label}
              <span className="conn-tab-n">{n}</span>
            </button>
          );
        })}
      </div>

      <div className="conn-grid">
        {list.map((c) => (
          <ConnCard key={c.id} conn={c} onOpen={() => setOpen(c)} />
        ))}
        <button
          className="conn-card conn-card-add"
          type="button"
          onClick={() => {
            /* from market — wired in S11 */
          }}
        >
          <div className="conn-card-add-mark">
            <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M3 8h10M8 3v10" />
            </svg>
          </div>
          <div className="conn-card-add-l">添加新连接</div>
          <div className="conn-card-add-s meta-mono">从市场或自定义 MCP</div>
        </button>
      </div>

      <ConnDrawer conn={open} onClose={() => setOpen(null)} />
    </>
  );
}
