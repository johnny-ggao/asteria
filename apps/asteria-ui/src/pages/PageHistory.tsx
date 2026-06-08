import { useEffect, useState } from "react";
import type { NavId } from "../shell/Sidebar";
import { conversationsApi, type ConversationListItemDto } from "../api/conversations";
import { useApiClient, useBootstrap } from "../runtime/RuntimeProvider";

type Scope = "all" | "pinned" | "archived";

interface ConvEntry {
  id: string;
  day: string;
  date: string;
  agent: string;
  agentName: string;
  title: string;
  preview: string;
  turns: number;
  words: number;
  pinned: boolean;
  archived: boolean;
}

interface Group {
  label: string;
  items: ConvEntry[];
}

/** Classify a UTC ISO date string into a day-group label */
function dayLabel(iso: string): string {
  const now = new Date();
  const d = new Date(iso);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(todayStart.getTime() - 86400_000);
  const weekStart = new Date(todayStart.getTime() - todayStart.getDay() * 86400_000);
  if (d >= todayStart) {return "今天";}
  if (d >= yesterday) {return "昨天";}
  if (d >= weekStart) {return "本周早些";}
  return "更早";
}

/** Format ISO to short time or weekday */
function shortDate(iso: string): string {
  const now = new Date();
  const d = new Date(iso);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(todayStart.getTime() - 86400_000);
  const weekStart = new Date(todayStart.getTime() - todayStart.getDay() * 86400_000);
  if (d >= todayStart) {
    return d.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
  }
  if (d >= yesterday) {return "昨天";}
  if (d >= weekStart) {
    const days = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
    return days[d.getDay()] ?? "";
  }
  return d.toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" });
}

function dtoToEntry(dto: ConversationListItemDto, agentName: string): ConvEntry {
  const dateStr = dto.updatedAt ?? dto.createdAt;
  return {
    id: dto.id,
    day: dayLabel(dateStr),
    date: shortDate(dateStr),
    agent: dto.agentId.slice(0, 2).toUpperCase(),
    agentName: agentName || dto.agentId,
    title: dto.title || "（无标题）",
    preview: dto.preview,
    turns: dto.messageCount,
    words: dto.wordCount,
    pinned: dto.pinned,
    archived: dto.archived,
  };
}

const DEMO_DATA: ConvEntry[] = [
  { id: "1", day: "今天",     date: "14:38", agent: "RC", agentName: "研发协作员", title: "00-base.css 滚动条 hover 显隐",         preview: "改完了。要点:静止状态 thumb opacity 0…",                    turns: 12, words: 2840, pinned: true,   archived: false },
  { id: "2", day: "今天",     date: "11:02", agent: "WT", agentName: "写作官",     title: "Q2 周报草稿,需要更克制",                preview: "我把上一版的形容词砍了一半,你看看…",                            turns: 6,  words: 1280, pinned: false,  archived: false },
  { id: "3", day: "今天",     date: "09:18", agent: "RC", agentName: "研发协作员", title: "清理 ed2-pane 里冗余的 padding",         preview: "我对照设计 token 改了 3 处。需要你 review…",                    turns: 4,  words: 580,  pinned: false,  archived: false },
  { id: "4", day: "昨天",     date: "21:14", agent: "RS", agentName: "研究员",     title: "Liquid Glass 的设计语言历史",            preview: "它最早出现在 macOS Tahoe…",                                       turns: 21, words: 4120, pinned: false,  archived: false },
  { id: "5", day: "昨天",     date: "17:50", agent: "DS", agentName: "设计批评家", title: "设置页的卡片密度太低",                    preview: "建议改成两栏 form-row,标签放左边…",                              turns: 4,  words: 720,  pinned: true,   archived: false },
  { id: "6", day: "本周早些", date: "周二",  agent: "RC", agentName: "研发协作员", title: "subagent-fold 的 hover 状态",            preview: "已经把 hover 时的 border 和 bg 都对上了…",                       turns: 18, words: 3010, pinned: false,  archived: false },
  { id: "7", day: "本周早些", date: "周一",  agent: "RC", agentName: "研发协作员", title: "验证器一直说 console 有错",              preview: "不是我们的代码,是 fonts.googleapis…",                              turns: 9,  words: 1610, pinned: false,  archived: true  },
  { id: "8", day: "本周早些", date: "周一",  agent: "WT", agentName: "写作官",     title: "发布说明 v0.41 终稿",                    preview: "把 changelog 重新分组成「修复 / 改进 / 实验」…",                  turns: 11, words: 2240, pinned: false,  archived: true  },
];

interface PageHistoryProps {
  onNav: (id: NavId | "settings") => void;
}

export function PageHistory({ onNav }: PageHistoryProps) {
  const apiClient = useApiClient();
  const { agents, bootstrapped } = useBootstrap();

  const [scope, setScope] = useState<Scope>("all");
  const [agentFilter, setAgentFilter] = useState<string>("all");
  const [q, setQ] = useState("");
  const [liveData, setLiveData] = useState<ConvEntry[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  const useDemoFallback = !apiClient || !bootstrapped;

  useEffect(() => {
    if (!apiClient || !bootstrapped) {
      setLiveData(null);
      setLoading(false);
      setLoadFailed(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setLoadFailed(false);
    conversationsApi.list(apiClient).then((dtos) => {
      if (cancelled) {return;}
      const agentNameMap = new Map(agents.map((a) => [a.id, a.name]));
      const entries = dtos.map((dto) =>
        dtoToEntry(
          dto,
          agentNameMap.get(dto.agentId) ?? dto.agentId,
        ),
      );
      setLiveData(entries);
      setLoadFailed(false);
    }).catch((err) => {
      if (!cancelled) {
        console.error("[PageHistory] failed to load conversations:", err);
        setLiveData([]);
        setLoadFailed(true);
      }
    }).finally(() => {
      if (!cancelled) {setLoading(false);}
    });
    return () => { cancelled = true; };
  }, [apiClient, agents, bootstrapped]);

  // Never show demo cards while the real list is loading — demo ids (e.g. "1")
  // are not valid conversation ids and open an empty conv page.
  const data = useDemoFallback ? DEMO_DATA : (liveData ?? []);

  const list = data.filter((c) =>
    (scope === "all" || (scope === "pinned" && c.pinned) || (scope === "archived" && c.archived)) &&
    (agentFilter === "all" || c.agent === agentFilter) &&
    (!q || c.title.includes(q) || c.preview.includes(q))
  );

  const groups = list.reduce<Group[]>((acc, it) => {
    const last = acc[acc.length - 1];
    if (last && last.label === it.day) {
      return [...acc.slice(0, -1), { ...last, items: [...last.items, it] }];
    }
    return [...acc, { label: it.day, items: [it] }];
  }, []);

  const agentEntries = Array.from(new Map(data.map((c) => [c.agent, c])).values());
  const counts = {
    all:      data.length,
    pinned:   data.filter((c) => c.pinned).length,
    archived: data.filter((c) => c.archived).length,
  };

  return (
    <div className="hist-shell">
      <aside className="hist-rail">
        <div className="hist-rail-search">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
            <circle cx="7" cy="7" r="4.5"/>
            <path d="M11 11l3 3"/>
          </svg>
          <input
            placeholder="搜索对话…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {q && (
            <button onClick={() => setQ("")} aria-label="清除">×</button>
          )}
        </div>

        <div className="hist-rail-section">
          <div className="hist-rail-h meta-mono">范围</div>
          <button
            className={"hist-rail-item" + (scope === "all" ? " is-active" : "")}
            onClick={() => setScope("all")}
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="2.5" y="3" width="11" height="3" rx="0.5"/>
              <rect x="2.5" y="7" width="11" height="3" rx="0.5"/>
              <rect x="2.5" y="11" width="11" height="2" rx="0.5"/>
            </svg>
            <span>全部</span>
            <span className="hist-rail-n">{counts.all}</span>
          </button>
          <button
            className={"hist-rail-item" + (scope === "pinned" ? " is-active" : "")}
            onClick={() => setScope("pinned")}
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M10 2l4 4-2 1-1 4-3-3-4 4 4-4-3-3 4-1 1-2z"/>
            </svg>
            <span>置顶</span>
            <span className="hist-rail-n">{counts.pinned}</span>
          </button>
          <button
            className={"hist-rail-item" + (scope === "archived" ? " is-active" : "")}
            onClick={() => setScope("archived")}
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="2" y="3" width="12" height="3" rx="0.5"/>
              <path d="M3 6v7h10V6M6.5 9h3"/>
            </svg>
            <span>归档</span>
            <span className="hist-rail-n">{counts.archived}</span>
          </button>
        </div>

        <div className="hist-rail-section">
          <div className="hist-rail-h meta-mono">智能体</div>
          <button
            className={"hist-rail-item" + (agentFilter === "all" ? " is-active" : "")}
            onClick={() => setAgentFilter("all")}
          >
            <span className="hist-rail-dot" style={{ background: "var(--fill-2)" }}/>
            <span>全部智能体</span>
          </button>
          {agentEntries.map((a) => (
            <button
              key={a.agent}
              className={"hist-rail-item" + (agentFilter === a.agent ? " is-active" : "")}
              onClick={() => setAgentFilter(a.agent)}
            >
              <span className="hist-rail-dot"/>
              <span>{a.agentName}</span>
              <span className="hist-rail-n">{data.filter((c) => c.agent === a.agent).length}</span>
            </button>
          ))}
        </div>

        <div className="hist-rail-foot meta-mono">
          本月共 {data.length} 段对话<br/>
          {data.reduce((s, c) => s + c.words, 0).toLocaleString()} 字
        </div>
      </aside>

      <main className="hist-main">
        <div className="hist-main-h">
          <h1 className="page-title" style={{ margin: 0 }}>历史</h1>
          <div className="hist-main-actions">
            <span className="meta-mono" style={{ fontSize: 11, color: "var(--text-3)" }}>
              {list.length} 条 · 按时间倒序
            </span>
            <button className="btn btn-sm">导出</button>
          </div>
        </div>

        {loading ? (
          <div className="hist-empty">
            <div className="hist-empty-mark">…</div>
            <div>加载对话历史…</div>
          </div>
        ) : loadFailed && !useDemoFallback ? (
          <div className="hist-empty">
            <div className="hist-empty-mark">!</div>
            <div>无法加载对话列表</div>
            <div className="meta-mono" style={{ fontSize: 11, color: "var(--text-3)" }}>
              请确认后端已启动后刷新页面
            </div>
          </div>
        ) : groups.length === 0 ? (
          <div className="hist-empty">
            <div className="hist-empty-mark">∅</div>
            <div>没有匹配的对话</div>
            <div className="meta-mono" style={{ fontSize: 11, color: "var(--text-3)" }}>
              试试切换范围或清空搜索
            </div>
          </div>
        ) : groups.map((g, gi) => (
          <section key={gi} className="hist-section">
            <div className="hist-section-h">
              <div className="hist-section-l meta-mono">{g.label}</div>
              <div className="hist-section-rule"/>
              <div className="hist-section-n meta-mono">{g.items.length}</div>
            </div>
            <div className="hist-cards">
              {g.items.map((it) => (
                <a
                  key={it.id}
                  className="hist-card"
                  onClick={(e) => { e.preventDefault(); window.location.hash = `conv?c=${encodeURIComponent(it.id)}`; }}
                  href={`#conv?c=${encodeURIComponent(it.id)}`}
                >
                  <div className="hist-card-time meta-mono">{it.date}</div>
                  <div className="hist-card-mark">{it.agent}</div>
                  <div className="hist-card-body">
                    <div className="hist-card-top">
                      <div className="hist-card-title">{it.title}</div>
                      <div className="hist-card-flags">
                        {it.pinned && (
                          <span className="chip chip-brand">
                            <svg width="10" height="10" viewBox="0 0 16 16" fill="currentColor">
                              <path d="M10 2l4 4-2 1-1 4-3-3-4 4 4-4-3-3 4-1 1-2z"/>
                            </svg>
                            置顶
                          </span>
                        )}
                        {it.archived && <span className="chip">归档</span>}
                      </div>
                    </div>
                    <div className="hist-card-preview">{it.preview}</div>
                    <div className="hist-card-foot meta-mono">
                      <span className="hist-card-agent">● {it.agentName}</span>
                      <span style={{ opacity: 0.4 }}>·</span>
                      <span>{it.turns} 轮</span>
                      <span style={{ opacity: 0.4 }}>·</span>
                      <span>{it.words.toLocaleString()} 字</span>
                    </div>
                  </div>
                </a>
              ))}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
