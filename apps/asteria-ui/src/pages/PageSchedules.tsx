/**
 * PageSchedules — Schedule task page (list + inline editor).
 * Ported from .design-handoff/project/shared/pages-rest.jsx PageSchedules + ScheduleEditor.
 *
 * Design constraints:
 *   - Two modes: list (default) and editor (page-level sub-view, not a modal).
 *   - ScheduleEditor is a full-page sub-view replacing the list; no overlay/portal needed.
 *   - Static demo data; real wiring in S11.
 *   - Supports ?fidelity=sched-editor URL param for harness capture.
 */

import { useMemo, useState } from "react";
import type { NavId } from "../shell/Sidebar";
import { PixelAvatar } from "./agents/PixelAvatar";

// ——— Data types ———

interface SchedEntry {
  id: string;
  name: string;
  desc: string;
  meta: string;
  tag: "运行中" | "已暂停";
  when: "cron" | "event";
  expr: string;
  agent: string;
  deliver: "email" | "slack" | "thread";
  last: string;
  triggers: number;
}

const SCHED_DATA: SchedEntry[] = [
  {
    id: "s1",
    name: "每周一 09:00 · 周报草稿",
    desc: "由「研发协作员」起草,发到我邮箱",
    meta: "下次:周一 09:00",
    tag: "运行中",
    when: "cron",
    expr: "0 9 * * 1",
    agent: "rc",
    deliver: "email",
    last: "上周一 09:01 · 已送达",
    triggers: 12,
  },
  {
    id: "s2",
    name: "CHANGELOG 变更通知",
    desc: "检测到 CHANGELOG.md 改动,@me on Slack",
    meta: "上次触发:周二",
    tag: "运行中",
    when: "event",
    expr: "on push to CHANGELOG.md",
    agent: "rc",
    deliver: "slack",
    last: "周二 14:23 · 成功",
    triggers: 4,
  },
  {
    id: "s3",
    name: "每天 18:00 · 当日总结",
    desc: "汇总今天所有对话的关键结论",
    meta: "已暂停",
    tag: "已暂停",
    when: "cron",
    expr: "0 18 * * *",
    agent: "rs",
    deliver: "thread",
    last: "5 月 3 日 · 成功",
    triggers: 31,
  },
  {
    id: "s4",
    name: "PR 巡检 · 每小时",
    desc: "检查待 review 的 PR,>4h 未响应在 Slack 提醒",
    meta: "下次:整点",
    tag: "运行中",
    when: "cron",
    expr: "0 * * * *",
    agent: "rc",
    deliver: "slack",
    last: "13:00 · 成功",
    triggers: 84,
  },
];

const SCHED_AGENTS = [
  { id: "rc", name: "研发协作员", avatar: "glasses" },
  { id: "rs", name: "研究员", avatar: "teal" },
  { id: "ds", name: "设计批评家", avatar: "purple" },
];

const SCHED_TEMPLATES = [
  { id: "weekly", glyph: "⏱", label: "每周报告", desc: "每周一 09:00 起草周报", when: "cron" as const, expr: "0 9 * * 1" },
  { id: "daily",  glyph: "☼", label: "每日总结", desc: "每天 18:00 汇总当天对话", when: "cron" as const, expr: "0 18 * * *" },
  { id: "commit", glyph: "⚡", label: "提交触发", desc: "某个文件改动后触发", when: "event" as const, expr: "on push" },
  { id: "blank",  glyph: "✦", label: "从空白开始", desc: "自定义所有字段", when: "cron" as const, expr: "0 9 * * *" },
];

const SCHED_DELIVERY = [
  { id: "email",  label: "我的邮箱",     sub: "lin@vulture.dev" },
  { id: "slack",  label: "Slack",        sub: "#release  · @me" },
  { id: "thread", label: "推送到对话流", sub: "在「对话」里出现新消息" },
];

// ——— Helpers ———

function describeCron(when: "cron" | "event", expr: string): string {
  if (when === "event") {return `当 ${expr.replace(/^on /, "")} 时触发`;}
  const p = expr.split(" ");
  if (p.length !== 5) {return expr;}
  const [m, h, dom, , dow] = p;
  const t = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  if (dow === "1") {return `每周一 ${t} 触发`;}
  if (dow === "1-5") {return `工作日 ${t} 触发`;}
  if (dow === "*" && dom === "*") {return `每天 ${t} 触发`;}
  if (dom === "1") {return `每月 1 号 ${t} 触发`;}
  return `cron · ${expr}`;
}

function nextRunPreview(when: "cron" | "event", expr: string): string {
  if (when === "event") {return "事件触发,无固定时间";}
  const desc = describeCron(when, expr);
  return desc.replace("触发", "·  距下次约 18 小时");
}

// ——— Small atoms ———

function Toggle({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <span
      className={"tog" + (checked ? " is-on" : "")}
      onClick={(e) => { e.stopPropagation(); onChange(); }}
      role="switch"
      aria-checked={checked}
    >
      <span className="tog-thumb" />
    </span>
  );
}

interface BlockProps {
  title: string;
  sub?: string;
  children: React.ReactNode;
}

function Block({ title, sub, children }: BlockProps) {
  return (
    <section className="ed2-block">
      <header className="ed2-block-h">
        <div>
          <h3 className="ed2-block-title">{title}</h3>
          {sub && <p className="ed2-block-sub">{sub}</p>}
        </div>
      </header>
      <div className="ed2-block-body">{children}</div>
    </section>
  );
}

interface FormRowProps {
  label: string;
  hint?: string;
  children: React.ReactNode;
}

function FormRow({ label, hint, children }: FormRowProps) {
  return (
    <div className="form-row">
      <div className="form-row-lhs">
        <div className="form-row-label">{label}</div>
        {hint && <div className="form-row-hint">{hint}</div>}
      </div>
      <div className="form-row-rhs">{children}</div>
    </div>
  );
}

// ——— CronPicker ———

interface CronPickerProps {
  expr: string;
  setExpr: (v: string) => void;
}

function CronPicker({ expr, setExpr }: CronPickerProps) {
  const parts = expr.split(" ");
  const [m, h] = parts.length === 5 ? parts : ["0", "9", "*", "*", "1"];
  const PRESETS = [
    { l: "每天",      v: `${m || 0} ${h || 9} * * *` },
    { l: "每周一",    v: `${m || 0} ${h || 9} * * 1` },
    { l: "每月 1 号", v: `${m || 0} ${h || 9} 1 * *` },
    { l: "工作日",    v: `${m || 0} ${h || 9} * * 1-5` },
  ];
  return (
    <div className="cron-pick">
      <div className="cron-pills">
        {PRESETS.map((p) => (
          <button
            key={p.l}
            type="button"
            className={"pill" + (expr === p.v ? " is-active" : "")}
            onClick={() => setExpr(p.v)}
          >
            {p.l}
          </button>
        ))}
      </div>
      <div className="cron-time">
        <label className="cron-time-l">时间</label>
        <input
          type="time"
          className="input cron-time-input"
          value={`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`}
          onChange={(e) => {
            const [hh, mm] = e.target.value.split(":");
            const np = expr.split(" ");
            np[0] = String(Number(mm));
            np[1] = String(Number(hh));
            setExpr(np.join(" "));
          }}
        />
        <code className="cron-expr meta-mono">cron · {expr}</code>
      </div>
    </div>
  );
}

// ——— EventPicker ———

interface EventPickerProps {
  expr: string;
  setExpr: (v: string) => void;
}

function EventPicker({ expr, setExpr }: EventPickerProps) {
  const EVENTS = [
    "on push to CHANGELOG.md",
    "on issue assigned to me",
    "on Linear ticket → Done",
    "on Slack mention #release",
  ];
  return (
    <div className="event-pick">
      {EVENTS.map((ev) => (
        <label
          key={ev}
          className={"event-row" + (expr === ev ? " is-picked" : "")}
          onClick={() => setExpr(ev)}
        >
          <span className="event-mark" />
          <span className="event-text meta-mono">⚡ {ev}</span>
        </label>
      ))}
    </div>
  );
}

// ——— ScheduleEditor ———

interface ScheduleEditorProps {
  id: string | null;
  onBack: () => void;
}

function ScheduleEditor({ id, onBack }: ScheduleEditorProps) {
  const isNew = !id;

  const seedById: Record<string, {
    tpl: string; name: string; desc: string; when: "cron" | "event";
    expr: string; agent: string; deliver: "email" | "slack" | "thread";
    prompt: string; enabled: boolean;
  }> = {
    s1: { tpl: "weekly",  name: "每周一 09:00 · 周报草稿", desc: "起草上周关键事项,发到我的邮箱",  when: "cron",  expr: "0 9 * * 1",            agent: "rc", deliver: "email",  prompt: "汇总上周所有对话的关键结论与待办,标题用「Vulture 周报 · YYYY-MM-DD」,markdown,200 字内。", enabled: true },
    s2: { tpl: "commit",  name: "CHANGELOG 变更通知",      desc: "检测到 CHANGELOG.md 改动后通知", when: "event", expr: "on push to CHANGELOG.md", agent: "rc", deliver: "slack",  prompt: "读 CHANGELOG.md 的最近改动,生成一句话总结,@me on Slack。", enabled: true },
    s3: { tpl: "daily",   name: "每天 18:00 · 当日总结",   desc: "汇总今天所有对话的关键结论",     when: "cron",  expr: "0 18 * * *",           agent: "rs", deliver: "thread", prompt: "汇总今天所有对话的关键结论与待办。", enabled: false },
  };

  const seed = id && id in seedById
    ? seedById[id]
    : { tpl: "blank", name: "", desc: "", when: "cron" as const, expr: "0 9 * * 1", agent: "rc", deliver: "email" as const, prompt: "", enabled: true };

  const [tpl, setTpl] = useState(seed.tpl);
  const [name, setName] = useState(seed.name);
  const [desc, setDesc] = useState(seed.desc);
  const [when, setWhen] = useState<"cron" | "event">(seed.when);
  const [expr, setExpr] = useState(seed.expr);
  const [agent, setAgent] = useState(seed.agent);
  const [deliver, setDeliver] = useState<"email" | "slack" | "thread">(seed.deliver);
  const [prompt, setPrompt] = useState(seed.prompt);
  const [enabled, setEnabled] = useState(seed.enabled);

  const pickTpl = (t: typeof SCHED_TEMPLATES[number]) => {
    setTpl(t.id);
    setWhen(t.when);
    setExpr(t.expr);
    if (isNew && !name) {
      setName(t.label === "从空白开始" ? "" : t.label);
      setDesc(t.desc);
    }
  };

  const cronHuman = useMemo(() => describeCron(when, expr), [when, expr]);
  const agentObj = SCHED_AGENTS.find((x) => x.id === agent) ?? SCHED_AGENTS[0];

  return (
    <div className="ed2">
      <div className="ed2-bar">
        <button className="btn-icon" onClick={onBack} title="返回" aria-label="返回">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7">
            <path d="M10 3l-5 5 5 5"/>
          </svg>
        </button>
        <span className="ed2-crumb meta-mono">
          定时任务 <span className="ed2-crumb-sep">/</span> {isNew ? "新建任务" : name}
        </span>
        {!isNew && <span className="ed2-crumb-meta meta-mono">3 天前更新 · 共触发 12 次</span>}
        <div style={{ flex: 1 }} />
        {!isNew && <button className="btn btn-sm">立即试运行</button>}
        {!isNew && <button className="btn btn-sm">删除</button>}
        <button className="btn btn-primary btn-sm">{isNew ? "创建" : "保存"}</button>
      </div>

      {/* hero */}
      <header className="ed2-hero sched-hero">
        <div className="sched-hero-clock">
          <svg viewBox="0 0 64 64" width="84" height="84" fill="none" stroke="currentColor" strokeWidth="1.5">
            <circle cx="32" cy="32" r="28"/>
            <circle cx="32" cy="32" r="22" strokeOpacity="0.18"/>
            <path d="M32 17v15l9 7" strokeLinecap="round"/>
            <circle cx="32" cy="32" r="1.6" fill="currentColor"/>
            <path d="M32 6v3M32 55v3M6 32h3M55 32h3"/>
          </svg>
        </div>
        <div className="ed2-hero-text">
          <div className="ed2-hero-eyebrow meta-mono">
            <span className={"chip " + (enabled ? "chip-success" : "")}>
              {enabled && <span className="chip-dot"/>}
              {enabled ? "运行中" : "已暂停"}
            </span>
            <span>· {when === "cron" ? "定时" : "事件"}</span>
            <span>· 由 {agentObj.name} 执行</span>
          </div>
          <h1 className="ed2-hero-name">{name || "新建定时任务"}</h1>
          <p className="ed2-hero-quote">{cronHuman}</p>
        </div>
      </header>

      <div className="ed2-body sched-body">
        <main className="ed2-main">
          <div className="ed2-pane">
            {isNew && (
              <Block title="选择模板" sub="从一个常见模板开始,后面所有字段都能改。">
                <div className="sched-tpl-grid">
                  {SCHED_TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={"sched-tpl" + (tpl === t.id ? " is-picked" : "")}
                      onClick={() => pickTpl(t)}
                    >
                      <div className="sched-tpl-glyph">{t.glyph}</div>
                      <div className="sched-tpl-label">{t.label}</div>
                      <div className="sched-tpl-desc">{t.desc}</div>
                    </button>
                  ))}
                </div>
              </Block>
            )}

            <Block title="基本信息">
              <FormRow label="名字">
                <input
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例如:每周一 · 周报草稿"
                />
              </FormRow>
              <FormRow label="一句话描述" hint="出现在列表里。">
                <input
                  className="input"
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                />
              </FormRow>
              <FormRow label="状态" hint="保存后立刻生效。">
                <label className="sched-toggle-row">
                  <Toggle checked={enabled} onChange={() => setEnabled((v) => !v)} />
                  <span>{enabled ? "运行中" : "已暂停"}</span>
                </label>
              </FormRow>
            </Block>

            <Block title="触发方式" sub="按时间或按事件。事件类型可以在保存后接入 webhook。">
              <div className="seg seg-lg" role="tablist">
                <button
                  type="button"
                  className={"seg-btn" + (when === "cron" ? " is-active" : "")}
                  onClick={() => setWhen("cron")}
                >
                  定时
                </button>
                <button
                  type="button"
                  className={"seg-btn" + (when === "event" ? " is-active" : "")}
                  onClick={() => setWhen("event")}
                >
                  事件
                </button>
              </div>
              {when === "cron" ? (
                <CronPicker expr={expr} setExpr={setExpr} />
              ) : (
                <EventPicker expr={expr} setExpr={setExpr} />
              )}
              <div className="sched-preview">
                <span className="meta-mono sched-preview-l">下次触发</span>
                <span className="sched-preview-v">{nextRunPreview(when, expr)}</span>
              </div>
            </Block>

            <Block
              title="执行的智能体"
              sub="任务运行时这个智能体会被实例化。它的工具与核心文件都会被加载。"
            >
              <div className="sched-agent-pick">
                {SCHED_AGENTS.map((x) => (
                  <button
                    key={x.id}
                    type="button"
                    className={"sched-agent" + (agent === x.id ? " is-picked" : "")}
                    onClick={() => setAgent(x.id)}
                  >
                    <PixelAvatar id={x.avatar} size={36} />
                    <span>{x.name}</span>
                  </button>
                ))}
              </div>
            </Block>

            <Block
              title="提示词"
              sub="任务运行时塞进对话的第一条用户消息。可以引用变量,例如 {{today}}、{{last_run}}。"
            >
              <textarea
                className="input ed-textarea"
                rows={6}
                placeholder="例如:汇总上周所有对话的关键结论与待办,markdown,200 字内。"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
              />
              <div className="form-meta meta-mono">
                {prompt.length} 字 · 支持变量 <code>{"{{today}}"}</code> <code>{"{{last_run}}"}</code>
              </div>
            </Block>

            <Block title="结果发送到" sub="任务完成后,把智能体的最终回答发到这里。">
              <div className="sched-deliver">
                {SCHED_DELIVERY.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className={"sched-deliver-row" + (deliver === d.id ? " is-picked" : "")}
                    onClick={() => setDeliver(d.id as typeof deliver)}
                  >
                    <span className="sched-deliver-mark"/>
                    <div className="sched-deliver-text">
                      <div className="sched-deliver-l">{d.label}</div>
                      <div className="sched-deliver-s meta-mono">{d.sub}</div>
                    </div>
                    <span className="sched-deliver-tick">
                      {deliver === d.id && (
                        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M3 8l4 4 6-8"/>
                        </svg>
                      )}
                    </span>
                  </button>
                ))}
              </div>
            </Block>
          </div>
        </main>
      </div>
    </div>
  );
}

// ——— Read ?fidelity param for harness state driving ———

function getFidelityState(): string | null {
  try {
    return new URLSearchParams(window.location.search).get("fidelity");
  } catch {
    return null;
  }
}

// ——— PageSchedules ———

interface PageSchedulesProps {
  onNav: (id: NavId | "settings") => void;
}

type ViewState = { mode: "list" } | { mode: "edit"; id: string | null };

export function PageSchedules({ onNav: _onNav }: PageSchedulesProps) {
  // Harness: open editor for editor (or legacy sched-editor) fidelity state
  const fidelityState = getFidelityState();
  const initialView: ViewState =
    fidelityState === "editor" || fidelityState === "sched-editor"
      ? { mode: "edit", id: "s1" }
      : { mode: "list" };

  const [view, setView] = useState<ViewState>(initialView);
  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");

  if (view.mode === "edit") {
    return (
      <ScheduleEditor
        id={view.id}
        onBack={() => setView({ mode: "list" })}
      />
    );
  }

  const counts = {
    all:    SCHED_DATA.length,
    active: SCHED_DATA.filter((i) => i.tag === "运行中").length,
    paused: SCHED_DATA.filter((i) => i.tag === "已暂停").length,
    cron:   SCHED_DATA.filter((i) => i.when === "cron").length,
    event:  SCHED_DATA.filter((i) => i.when === "event").length,
  };

  const filtered = SCHED_DATA
    .filter((i) =>
      tab === "all"
        || (tab === "active" && i.tag === "运行中")
        || (tab === "paused" && i.tag === "已暂停")
        || (tab === "cron"   && i.when === "cron")
        || (tab === "event"  && i.when === "event"),
    )
    .filter(
      (i) => !q || i.name.toLowerCase().includes(q.toLowerCase()) || i.desc.toLowerCase().includes(q.toLowerCase()),
    );

  const totalTriggers = SCHED_DATA.reduce((s, i) => s + i.triggers, 0);

  return (
    <div style={{ position: "relative", height: "100%", overflow: "hidden auto" }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">定时任务</h1>
          <p className="page-sub">按时间或事件触发的智能体动作。可以发到邮箱、Slack 或对话流。</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => setView({ mode: "edit", id: null })}
        >
          <svg className="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M12 5v14M5 12h14"/>
          </svg>
          新建任务
        </button>
      </div>

      <div className="conn-summary">
        <div className="conn-stat">
          <span className="conn-stat-n">{counts.active}</span>
          <span className="conn-stat-l">运行中</span>
        </div>
        <div className="conn-stat">
          <span className="conn-stat-n">{counts.paused}</span>
          <span className="conn-stat-l">已暂停</span>
        </div>
        <div className="conn-stat">
          <span className="conn-stat-n">{totalTriggers}</span>
          <span className="conn-stat-l">本月触发</span>
        </div>
        <div style={{ flex: 1 }} />
        <div className="conn-search">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7">
            <circle cx="7" cy="7" r="4.5"/>
            <path d="M11 11l3 3"/>
          </svg>
          <input
            placeholder="搜索任务"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      <div className="conn-tabs">
        {([
          ["all",    "全部"],
          ["active", "运行中"],
          ["paused", "已暂停"],
          ["cron",   "定时"],
          ["event",  "事件"],
        ] as [string, string][]).map(([k, l]) => (
          <button
            key={k}
            type="button"
            className={"conn-tab" + (tab === k ? " is-active" : "")}
            onClick={() => setTab(k)}
          >
            {l} <span className="conn-tab-n">{counts[k as keyof typeof counts]}</span>
          </button>
        ))}
      </div>

      <div className="sched-list">
        {filtered.map((it) => (
          <button
            key={it.id}
            type="button"
            className={"sched-row" + (it.tag === "已暂停" ? " is-paused" : "")}
            onClick={() => setView({ mode: "edit", id: it.id })}
          >
            <div className="sched-row-mark">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
                <circle cx="8" cy="8.5" r="5.5"/>
                <path d="M8 5v3.5l2 1.5"/>
              </svg>
            </div>
            <div className="sched-row-main">
              <div className="sched-row-h">
                <div className="sched-row-name">{it.name}</div>
                <span className={"chip " + (it.tag === "运行中" ? "chip-success" : "")}>
                  {it.tag === "运行中" && <span className="chip-dot"/>}
                  {it.tag}
                </span>
              </div>
              <div className="sched-row-desc">{it.desc}</div>
              <div className="sched-row-meta meta-mono">
                <span>{it.when === "cron" ? "⏱" : "⚡"} {it.expr}</span>
                <span className="dot-sep">·</span>
                <span>{it.last}</span>
              </div>
            </div>
            <div className="sched-row-cta meta-mono">{it.meta}</div>
            <svg className="sched-row-caret" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M6 4l4 4-4 4"/>
            </svg>
          </button>
        ))}
      </div>
    </div>
  );
}
