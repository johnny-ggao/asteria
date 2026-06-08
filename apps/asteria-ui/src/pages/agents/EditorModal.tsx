/**
 * EditorModal — agent editor modal rendered via Phase 5 Modal host.
 * Ported from .design-handoff/project/shared/pages-agents-editor.jsx
 *
 * 2026-05-30 — large Modal host centers against `.app-window`; `.content`
 * remains only the fallback host for isolated tests without the shell.
 */

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { NavId } from "../../shell/Sidebar";
import { Modal } from "../../components/modal/Modal";
import { AVATAR_DEFS, PixelAvatar } from "./PixelAvatar";
import type { AgentSkillBinding } from "@vulture/protocol/src/v1/agent";
import { agentsApi, type AgentDto, type SaveAgentRequest } from "../../api/agents";
import {
  BUILTIN_TOOL_NAMES,
  SAFE_TOOL_NAMES,
  presetBaseline,
  initialChecked,
  checklistToIncludeExclude,
} from "./toolScope";
import { skillsApi } from "../../api/skills";
import type { SkillListItem } from "../../api/skills";
import { pluginsApi } from "../../api/plugins";
import type { Plugin } from "@vulture/protocol/src/v1/plugin";
import { useApiClient } from "../../runtime/RuntimeProvider";
import {
  buildCategoryTabs,
  filterRows,
  liveItemToRow,
  type SkillRow,
} from "../pageSkillsAdapter";
import { toast } from "sonner";
import { ModelPicker } from "../../conv/composer/ModelPicker";

interface EditorModalProps {
  onNav: (id: NavId | "settings") => void;
  agentId?: string | null;
  triggerRef?: RefObject<HTMLElement>;
}

type EdTab = "identity" | "tools" | "skills" | "plugins" | "files";

const NAV: Array<[EdTab, string, string]> = [
  ["identity", "身份", "名字、头像、人格"],
  ["tools", "工具", "权限与预设"],
  ["skills", "技能", "/skill 命令"],
  ["plugins", "插件", "按智能体启用"],
  ["files", "核心文件", "自动加载的上下文"],
];


// AgentTone (en) → 现有中文 seg 文案的映射（seg 文案/className 不改）
const TONE_ZH: Record<string, string> = {
  rigorous: "严谨", neutral: "中立", direct: "直接", warm: "热情",
};

// AgentTone (zh) → AgentTone (en) 的映射
const TONE_EN: Record<string, "rigorous" | "neutral" | "direct" | "warm"> = {
  "严谨": "rigorous", "中立": "neutral", "直接": "direct", "热情": "warm",
};

function parseUserMd(content: string) {
  const nameMatch = content.match(/^-\s+\*\*Name\*\*:[^\S\r\n]*([^\n\r]*)/im);
  const langMatch = content.match(/^-\s+\*\*Language\*\*:[^\S\r\n]*([^\n\r]*)/im);
  const noteMatch = content.match(/^-\s+\*\*Note\*\*:[^\S\r\n]*([^\n\r]*)/im);
  const bgMatch = content.match(/^## BACKGROUND[^\S\r\n]*(?:\r?\n)?([\s\S]*)/im);

  // Blank-created agents have a minimal USER.md stub (`# USER\n`) with none of
  // these fields, so absent matches must yield empty strings — not demo values.
  return {
    name: nameMatch ? nameMatch[1].trim() : "",
    lang: langMatch ? langMatch[1].trim() : "",
    note: noteMatch ? noteMatch[1].trim() : "",
    bg: bgMatch ? bgMatch[1].trim() : "",
  };
}

function buildUserMd(userInfo: { name: string; lang: string; note: string; bg: string }) {
  return `# USER PROFILE

- **Name**: ${userInfo.name}
- **Language**: ${userInfo.lang}
- **Note**: ${userInfo.note}

## BACKGROUND
${userInfo.bg}`;
}

// ---- helpers ----

interface FormRowProps {
  label: string;
  hint?: string;
  children: React.ReactNode;
  required?: boolean;
}

function FormRow({ label, hint, children, required }: FormRowProps) {
  return (
    <div className="form-row">
      <div className="form-row-lhs">
        <div className="form-row-label">
          {label}
          {required && <span style={{ color: "#ef4444", marginLeft: 4 }}>*</span>}
        </div>
        {hint && <div className="form-row-hint">{hint}</div>}
      </div>
      <div className="form-row-rhs">{children}</div>
    </div>
  );
}

interface BlockProps {
  title?: React.ReactNode;
  sub?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}

function Block({ title, sub, action, children }: BlockProps) {
  const hasHeader = title != null;
  return (
    <section className={"ed2-block" + (hasHeader ? "" : " ed2-block--headless")}>
      {hasHeader && (
        <header className="ed2-block-h">
          <div>
            <h3 className="ed2-block-title">{title}</h3>
            {sub && <p className="ed2-block-sub">{sub}</p>}
          </div>
          {action}
        </header>
      )}
      <div className="ed2-block-body">{children}</div>
    </section>
  );
}

interface ToggleProps {
  checked: boolean;
  onChange?: () => void;
}

function Toggle({ checked, onChange }: ToggleProps) {
  return (
    <span
      className={"tog" + (checked ? " is-on" : "")}
      onClick={(e) => {
        e.stopPropagation();
        onChange?.();
      }}
      role="switch"
      aria-checked={checked}
    >
      <span className="tog-thumb" />
    </span>
  );
}

// 内置工具中文展示名(仅 UI 文案,工具真相在 toolScope.ts;新工具缺失映射时回退英文名)。
// keep tool names in sync with app/tools registry ToolRisk via toolScope.ts。
const TOOL_LABEL_ZH: Record<string, string> = {
  add_todo: "添加待办",
  browser_back: "浏览器后退",
  browser_click: "浏览器点击",
  browser_console: "浏览器控制台",
  browser_eval: "浏览器执行脚本",
  browser_get_images: "浏览器图片列表",
  browser_navigate: "浏览器导航",
  browser_press: "浏览器按键",
  browser_screenshot: "浏览器截图",
  browser_scroll: "浏览器滚动",
  browser_snapshot: "浏览器快照",
  browser_type: "浏览器输入",
  browser_vision: "浏览器视觉描述",
  create_profile_skill: "创建用户技能",
  get_context_files: "读取上下文文件",
  get_memory: "读取记忆",
  get_session_info: "读取会话信息",
  glob: "文件匹配",
  run_command: "执行命令",
  set_memory: "写入记忆",
  web_fetch: "抓取网页",
  write_file: "写入文件",
};

const TOOL_PRESET_OPTIONS: Array<[string, string]> = [
  ["general", "通用(全部工具)"],
  ["readonly", "只读(仅安全工具)"],
];

interface EdToolScopeProps {
  preset: string;
  setPreset: (v: string) => void;
  checked: ReadonlySet<string>;
  toggleTool: (name: string) => void;
}

/**
 * 工具范围编辑器(D-01):preset 下拉 + 所见即所得工具勾选清单。
 * 勾选状态即"该 agent 运行时可见的工具集",由 preset baseline + include/exclude 解析得到;
 * 切 preset 重置为新 baseline,逐项勾选转 include/exclude(由 toolScope.ts 纯逻辑承担)。
 * 复用现有 Toggle(role="switch") 作为工具/技能绑定开关。
 */
function EdToolScope({ preset, setPreset, checked, toggleTool }: EdToolScopeProps) {
  return (
    <Block
      title="工具范围"
      sub="选预设后逐项开关具体工具;勾上预设外的工具会加入,关掉预设内的会移除。"
    >
      <FormRow label="预设" hint="决定默认开启哪些工具">
        <select
          className="input"
          data-testid="tool-preset-select"
          value={preset}
          onChange={(e) => setPreset(e.target.value)}
        >
          {TOOL_PRESET_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </FormRow>
      <div className="ed-tool-list">
        {BUILTIN_TOOL_NAMES.map((name) => (
          <div className="ed-skill-row" data-tool={name} key={name}>
            <div className="ed-skill-main">
              <div className="ed-skill-name meta-mono">{name}</div>
              <div className="ed-skill-desc">{TOOL_LABEL_ZH[name] ?? name}</div>
            </div>
            <Toggle checked={checked.has(name)} onChange={() => toggleTool(name)} />
          </div>
        ))}
      </div>
    </Block>
  );
}

function EdTools({ preset, setPreset, checked, toggleTool }: EdToolScopeProps) {
  return (
    <div className="ed2-pane">
      <EdToolScope
        preset={preset}
        setPreset={setPreset}
        checked={checked}
        toggleTool={toggleTool}
      />
    </div>
  );
}

// ---- tab panes ----


interface EdIdentityProps {
  name: string;
  setName: (v: string) => void;
  avatar: string;
  setAvatar: (v: string) => void;
  persona: string;
  setPersona: (v: string) => void;
  tone: string;
  setTone: (v: string) => void;
  model: string;
  onSelectModel: (modelId: string) => void;
}

const AVATAR_GROUPS = [
  { k: "pixel", label: "像素风" },
  { k: "adv", label: "冒险家" },
  { k: "bot", label: "机器人" },
  { k: "lore", label: "洛蕾莱" },
];

function EdIdentity({
  name,
  setName,
  avatar,
  setAvatar,
  persona,
  setPersona,
  tone,
  setTone,
  model,
  onSelectModel,
}: EdIdentityProps) {
  const [group, setGroup] = useState("pixel");

  return (
    <div className="ed2-pane">
      <Block>
        <FormRow label="名字" required>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="请输入智能体名字（必填）"
          />
        </FormRow>
        <FormRow label="语气">
          <div className="seg">
            {["严谨", "中立", "直接", "热情"].map((t) => (
              <button
                key={t}
                type="button"
                className={"seg-btn" + (tone === t ? " is-active" : "")}
                onClick={() => setTone(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </FormRow>
      </Block>

      <Block title="头像" sub="选一个像素风预设，或上传自定义图片。">
        <div className="avatar-pick-v2">
          <div className="avatar-pick-current">
            <PixelAvatar id={avatar} size={92} ring />
          </div>
          <div className="avatar-pick-right">
            <div className="avatar-upload-row">
              <button className="btn btn-sm">
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                >
                  <path d="M8 11V3M5 6l3-3 3 3M3 13h10" />
                </svg>
                上传自定义图片
              </button>
              <span className="meta-mono avatar-upload-hint">支持 PNG · JPG · WebP</span>
            </div>
            <div className="avatar-group-pills">
              {AVATAR_GROUPS.map((g) => (
                <button
                  key={g.k}
                  type="button"
                  className={"pill" + (group === g.k ? " is-active" : "")}
                  onClick={() => setGroup(g.k)}
                >
                  {g.label}
                </button>
              ))}
            </div>
            <div className="avatar-pick-head">
              <span>选择预设头像</span>
              <button className="avatar-refresh" type="button">
                <svg
                  width="11"
                  height="11"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                >
                  <path d="M13 8a5 5 0 1 1-1.5-3.5M13 3v3h-3" />
                </svg>
                换一批
              </button>
            </div>
            <div className="avatar-grid">
              {AVATAR_DEFS.filter((a) => a.group === group).map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={"avatar-tile" + (avatar === a.id ? " is-picked" : "")}
                  onClick={() => setAvatar(a.id)}
                >
                  <PixelAvatar id={a.id} size={48} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </Block>

      <Block title={<>人格 <span style={{ color: "#ef4444" }}>*</span></>} sub="发给模型的 system prompt，影响语气和默认行为。">
        <textarea
          className="input ed-textarea"
          rows={9}
          value={persona}
          onChange={(e) => setPersona(e.target.value)}
          placeholder="请输入系统提示词（必填）"
        />
        <div className="form-meta form-meta-model-wrap">
          <ModelPicker selectedModelId={model} onSelectModel={onSelectModel} />
        </div>
      </Block>
    </div>
  );
}


const SKILL_CATEGORY_LABEL: Record<string, string> = {
  browser: "浏览器",
  code: "代码",
  research: "研究",
  developer: "开发",
  productivity: "效率",
  other: "其他",
};

function toggleSkillBinding(
  name: string,
  bindings: AgentSkillBinding[],
  onBindingsChange: (next: AgentSkillBinding[]) => void,
) {
  const bound = bindings.some((b) => b.name === name);
  if (bound) {
    onBindingsChange(bindings.filter((b) => b.name !== name));
  } else {
    onBindingsChange([...bindings, { name, version: "latest" }]);
  }
}

function EdSkillBindingRow({
  name,
  desc,
  catLabel,
  checked,
  onToggle,
}: {
  name: string;
  desc: string;
  catLabel: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="ed-skill-row">
      <div className="ed-skill-icon">
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
        >
          <path d="M3 8l4 4 6-8" />
        </svg>
      </div>
      <div className="ed-skill-main">
        <div className="ed-skill-name meta-mono">/{name}</div>
        <div className="ed-skill-desc">{desc || catLabel}</div>
      </div>
      <Toggle checked={checked} onChange={onToggle} />
    </div>
  );
}

function EdSkillsRecommendModal({
  open,
  items,
  bindings,
  onClose,
  onBindingsChange,
}: {
  open: boolean;
  items: SkillListItem[];
  bindings: AgentSkillBinding[];
  onClose: () => void;
  onBindingsChange: (next: AgentSkillBinding[]) => void;
}) {
  const [q, setQ] = useState("");
  const [activeCat, setActiveCat] = useState("all");
  if (!open) {return null;}

  const boundNames = new Set(bindings.map((b) => b.name));
  const rows = items.map(liveItemToRow);
  const tabs = buildCategoryTabs(rows);
  const visible = filterRows(rows, activeCat, q);

  return (
    <div className="ed-skills-picker-overlay" role="presentation">
      <div className="ed-skills-picker-scrim" onClick={onClose} />
      <div className="ed-skills-picker" role="dialog" aria-modal="true" aria-labelledby="ed-skills-picker-title">
        <header className="ed-skills-picker-h">
          <div>
            <h4 className="ed-skills-picker-title" id="ed-skills-picker-title">从推荐添加技能</h4>
            <p className="ed-skills-picker-sub">与「插件」页技能 tab 相同来源；打开开关即绑定到当前智能体，保存后生效。</p>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} title="关闭" aria-label="关闭">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M3 3l10 10M13 3L3 13"/>
            </svg>
          </button>
        </header>
        <div className="ed-skills-picker-toolbar">
          <div className="conn-search" style={{ flex: 1 }}>
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
              <circle cx="7" cy="7" r="4.5"/>
              <path d="M11 11l3 3"/>
            </svg>
            <input
              className="conn-search-in"
              placeholder="搜索技能…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
        {tabs.length > 1 && (
          <div className="conn-tabs ed-skills-picker-tabs" role="tablist">
            {tabs.map((c) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                className={"conn-tab" + (activeCat === c.id ? " is-active" : "")}
                onClick={() => setActiveCat(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>
        )}
        <div className="ed-skills-picker-body">
          {visible.length === 0 ? (
            <p className="form-row-hint">没有匹配的技能</p>
          ) : (
            visible.map((s) => (
              <EdSkillBindingRow
                key={s.name}
                name={s.name}
                desc={s.desc}
                catLabel={SKILL_CATEGORY_LABEL[s.cat] || s.scope}
                checked={boundNames.has(s.name)}
                onToggle={() => toggleSkillBinding(s.name, bindings, onBindingsChange)}
              />
            ))
          )}
        </div>
        <footer className="ed-skills-picker-foot">
          <span className="form-row-hint meta-mono">已绑定 {boundNames.size} 个</span>
          <div style={{ flex: 1 }}/>
          <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
            完成
          </button>
        </footer>
      </div>
    </div>
  );
}

function bindingRowsForAgent(
  bindings: AgentSkillBinding[],
  catalog: SkillListItem[],
): SkillRow[] {
  const byName = new Map(catalog.map((i) => [i.name, liveItemToRow(i)]));
  return bindings.map((b) => {
    const row = byName.get(b.name);
    if (row) {return row;}
    return {
      id: b.name,
      name: b.name,
      catalogDirName: b.name,
      desc: "技能目录中未找到该技能，可关闭开关移除此绑定",
      cat: "other",
      scope: "—",
      source: "profile",
      uses: 0,
      updated: "",
      // PAGE-02: neutral skill chip — empty string lets the consumer
      // (PageSkills .skill-row-glyph) fall back to its default neutral color
      // tokens. Purple OKLCH fallback retired per Phase 6 D-04.
      hue: "",
    };
  });
}

function EdSkills({
  bindings,
  onBindingsChange,
}: {
  bindings: AgentSkillBinding[];
  onBindingsChange: (next: AgentSkillBinding[]) => void;
}) {
  const apiClient = useApiClient();
  const [catalog, setCatalog] = useState<SkillListItem[]>([]);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (!apiClient) {return;}
    let cancelled = false;
    skillsApi
      .list(apiClient)
      .then((res) => {
        if (!cancelled) {
          setCatalog(res.items);
          setCatalogError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setCatalogError(err instanceof Error ? err.message : "加载技能目录失败");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [apiClient]);

  const enabledRows = bindingRowsForAgent(bindings, catalog);

  return (
    <div className="ed2-pane">
      <Block
        title="已启用技能"
        sub={
          <>
            仅显示已绑定到本智能体的技能；关闭开关可取消绑定。添加新技能请使用「从推荐添加技能」。
          </>
        }
        action={
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={!apiClient}
            onClick={() => setPickerOpen(true)}
          >
            从推荐添加技能
          </button>
        }
      >
        {catalogError && (
          <p className="form-row-hint" style={{ color: "var(--danger)" }} role="alert">
            {catalogError}
          </p>
        )}
        <div className="ed-skills-enabled-list">
          {enabledRows.length === 0 && !catalogError && (
            <div className="ed-skills-empty">
              <p className="form-row-hint">尚未启用任何技能。</p>
              <button
                type="button"
                className="btn btn-sm"
                disabled={!apiClient}
                onClick={() => setPickerOpen(true)}
              >
                从推荐添加技能
              </button>
            </div>
          )}
          {enabledRows.map((s) => (
            <EdSkillBindingRow
              key={s.name}
              name={s.name}
              desc={s.desc}
              catLabel={SKILL_CATEGORY_LABEL[s.cat] || s.scope}
              checked
              onToggle={() => toggleSkillBinding(s.name, bindings, onBindingsChange)}
            />
          ))}
        </div>
      </Block>
      <EdSkillsRecommendModal
        open={pickerOpen}
        items={catalog}
        bindings={bindings}
        onClose={() => setPickerOpen(false)}
        onBindingsChange={onBindingsChange}
      />
    </div>
  );
}

// Canonical agent core-file names. Mirrors AGENT_CORE_FILE_NAMES in
// apps/backend/app/routes/agents.py (order: AGENTS, SOUL, TOOLS, IDENTITY, USER).
// Used to preview the core-file set in the new-agent flow before the backend
// blank-create path has materialized the real files on save.
const AGENT_CORE_FILE_NAMES = [
  "AGENTS.md",
  "SOUL.md",
  "TOOLS.md",
  "IDENTITY.md",
  "USER.md",
] as const;

const FILE_DATA: Record<string, string> = {
  "AGENTS.md": `# AGENTS.md\n\n## 研发协作员守则\n- 先读再写。先口述要改哪几处,等用户确认。\n- 不知道就说不知道,不要编造文件路径。\n- patch 用 unified diff,小步提交。\n\n## 沟通\n- 中文为主;变量名、API 名保留英文。\n- 一段话讲完,不要 bullet 灌水。\n`,
  "styles/00-base.css": `:root {\n  --bg: oklch(0.985 0.005 95);\n  --surface: oklch(1 0 0);\n  --text-1: oklch(0.22 0.01 270);\n  --brand: oklch(0.66 0.17 50);\n}\n\nhtml, body { background: var(--bg); color: var(--text-1); }\n`,
  "CHANGELOG.md": `# Changelog\n\n## v1.4 — 2026-05-04\n- patch tool 改为强制需确认\n- system prompt 收紧到 286 tok\n\n## v1.3 — 2026-04-22\n- 接入 Linear 工具\n`,
};

interface FileDraftState {
  [key: string]: string;
}

function EdFiles({
  live,
  apiClient,
  agentId,
}: {
  live: AgentDto | null;
  apiClient: ReturnType<typeof useApiClient>;
  agentId?: string | null;
}) {
  // Use prop agentId first; fall back to live.id so files load immediately after creation
  // (new-agent flow: agentId prop is null until the parent re-mounts with a real id,
  // but live.id is available the moment the create response arrives).
  const effectiveId = agentId ?? live?.id ?? null;

  const [realFiles, setRealFiles] = useState<
    { name: string; size: string; tag: string }[] | null
  >(null);
  const [open, setOpen] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<Record<string, string>>({});
  const [drafts, setDrafts] = useState<FileDraftState>(FILE_DATA);
  const [userInfo, setUserInfo] = useState({
    name: "",
    lang: "",
    note: "",
    bg: "",
  });
  const upd = (k: string, v: string) => setUserInfo((s) => ({ ...s, [k]: v }));

  const fetchFiles = (id: string) => {
    if (!apiClient) {return;}
    agentsApi.listFiles(apiClient, id).then((res) => {
      setRealFiles(res.files.map((f) => ({
        name: f.name,
        size: f.size ? `${(f.size / 1024).toFixed(1)} KB` : "—",
        tag: f.missing ? "缺失" : "核心文件",
      })));
    }).catch((e) => console.error("[EdFiles] listFiles:", e));
  };

  // Fetch core file list whenever we have a resolvable agent id
  useEffect(() => {
    if (!apiClient || !effectiveId) {return;}
    fetchFiles(effectiveId);
  }, [apiClient, effectiveId]);

  // Fetch USER.md when files are loaded or USER.md is found in list
  useEffect(() => {
    if (!apiClient || !effectiveId || !realFiles) {return;}
    const hasUserMd = realFiles.some((f) => f.name === "USER.md");
    if (hasUserMd && fileContent["USER.md"] === undefined) {
      agentsApi.getFile(apiClient, effectiveId, "USER.md").then((res) => {
        const content = res.file.content ?? "";
        setFileContent((c) => ({ ...c, "USER.md": content }));
        setUserInfo(parseUserMd(content));
      }).catch((e) => console.error("[EdFiles] getFile USER.md:", e));
    }
  }, [apiClient, effectiveId, realFiles]);

  // Before real files load (or before the agent is saved at all), preview the
  // canonical core-file set so the tab is never blank. New unsaved agents tag
  // the files as pending creation; existing agents show a transient loading tag.
  const previewFiles = AGENT_CORE_FILE_NAMES.map((name) => ({
    name,
    size: "—",
    tag: effectiveId ? "加载中…" : "保存后生成",
  }));
  const files = realFiles ?? previewFiles;

  const openFile = (n: string) => {
    const isOpen = open === n;
    setOpen(isOpen ? null : n);
    if (!isOpen && realFiles && apiClient && effectiveId && fileContent[n] === undefined) {
      agentsApi.getFile(apiClient, effectiveId, n).then((res) => {
        const content = res.file.content ?? "";
        setFileContent((c) => ({ ...c, [n]: content }));
        if (n === "USER.md") {
          setUserInfo(parseUserMd(content));
        }
      }).catch((e) => console.error("[EdFiles] getFile:", e));
    }
  };

  const saveFile = async (name: string) => {
    if (!apiClient || !effectiveId) {return;}
    const content = fileContent[name] ?? "";
    try {
      await agentsApi.putFile(apiClient, effectiveId, name, content);
      toast.success(`文件 ${name} 保存成功`);
      fetchFiles(effectiveId);
      if (name === "USER.md") {
        setUserInfo(parseUserMd(content));
      }
    } catch (e) {
      console.error("[EdFiles] putFile:", e);
      toast.error(`文件 ${name} 保存失败`);
    }
  };

  const revertFile = async (name: string) => {
    if (!apiClient || !effectiveId) {return;}
    try {
      const res = await agentsApi.getFile(apiClient, effectiveId, name);
      const content = res.file.content ?? "";
      setFileContent((c) => ({ ...c, [name]: content }));
      if (name === "USER.md") {
        setUserInfo(parseUserMd(content));
      }
      toast.success(`文件 ${name} 已还原`);
    } catch (e) {
      console.error("[EdFiles] revertFile:", e);
      toast.error(`文件 ${name} 还原失败`);
    }
  };

  const saveUserInfo = async () => {
    if (!apiClient || !effectiveId) {return;}
    const userMdContent = buildUserMd(userInfo);
    try {
      await agentsApi.putFile(apiClient, effectiveId, "USER.md", userMdContent);
      setFileContent((c) => ({ ...c, "USER.md": userMdContent }));
      toast.success("用户信息保存成功");
      fetchFiles(effectiveId);
    } catch (e) {
      console.error("[EdFiles] saveUserInfo:", e);
      toast.error("用户信息保存失败");
    }
  };

  return (
    <div className="ed2-pane">
      <Block
        title="用户信息"
        action={
          realFiles && (
            <button className="btn btn-sm btn-primary" onClick={saveUserInfo}>
              保存用户信息
            </button>
          )
        }
      >
        <div className="form-row-grid">
          <div className="form-row form-row-col">
            <div className="form-row-lhs">
              <div className="form-row-label">如何称呼你</div>
            </div>
            <div className="form-row-rhs">
              <input
                className="input"
                value={userInfo.name}
                onChange={(e) => upd("name", e.target.value)}
                placeholder="例如：Lin / 林同学"
              />
            </div>
          </div>
          <div className="form-row form-row-col">
            <div className="form-row-lhs">
              <div className="form-row-label">偏好语言</div>
            </div>
            <div className="form-row-rhs">
              <div className="seg">
                {["中文", "English", "中英混合"].map((l) => (
                  <button
                    key={l}
                    type="button"
                    className={"seg-btn" + (userInfo.lang === l ? " is-active" : "")}
                    onClick={() => upd("lang", l)}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
        <FormRow label="备注" hint="一两句话介绍你自己">
          <input
            className="input"
            value={userInfo.note}
            onChange={(e) => upd("note", e.target.value)}
            placeholder="例如：全栈工程师，关注性能与可访问性"
          />
        </FormRow>
        <FormRow label="补充背景" hint="当前项目、技术栈、约定…自由填写">
          <textarea
            className="input ed-textarea"
            rows={5}
            value={userInfo.bg}
            onChange={(e) => upd("bg", e.target.value)}
            placeholder="例如：我在做一个 …项目，使用 …技术栈，代码风格上…"
          />
        </FormRow>
      </Block>

      <Block
        title="核心文件"
        sub={
          <>
            每次对话开始时自动加载，作为上下文 — 比如 <code>AGENTS.md</code> 这种长期约定。点击行打开编辑。
          </>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {files.map((f) => {
            const isOpen = open === f.name;
            const contentToShow = realFiles ? (fileContent[f.name] ?? "") : (drafts[f.name] ?? "");
            return (
              <div key={f.name} className={"ed-file-card" + (isOpen ? " is-open" : "")}>
                <button
                  type="button"
                  className="ed-file-row ed-file-row-btn"
                  onClick={() => openFile(f.name)}
                >
                  <svg
                    className="ed-file-ico"
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  >
                    <path d="M9 1H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V5z" />
                    <path d="M9 1v4h4" />
                  </svg>
                  <div className="ed-file-main">
                    <div className="ed-file-name meta-mono">{f.name}</div>
                    <div className="ed-file-meta meta-mono">
                      {f.size} · {f.tag}
                    </div>
                  </div>
                  <svg
                    className={"ed-file-caret" + (isOpen ? " is-open" : "")}
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                  >
                    <path d="M5 6l3 3 3-3" />
                  </svg>
                </button>
                {isOpen && (
                  <div className="ed-file-edit">
                    <div className="ed-file-edit-bar">
                      <span className="meta-mono ed-file-edit-path">{f.name}</span>
                      <div style={{ flex: 1 }} />
                      <button
                        className="btn btn-sm"
                        onClick={() => {
                          if (realFiles) {
                            revertFile(f.name);
                          } else {
                            setDrafts((d) => ({ ...d, [f.name]: FILE_DATA[f.name] }));
                          }
                        }}
                      >
                        还原
                      </button>
                      <button
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          if (realFiles) {
                            saveFile(f.name);
                          }
                        }}
                        disabled={!realFiles}
                      >
                        保存
                      </button>
                    </div>
                    <textarea
                      className="ed-file-edit-area meta-mono"
                      value={contentToShow}
                      onChange={(e) => {
                        if (realFiles) {
                          setFileContent((c) => ({ ...c, [f.name]: e.target.value }));
                        } else {
                          setDrafts((d) => ({ ...d, [f.name]: e.target.value }));
                        }
                      }}
                      spellCheck={false}
                      rows={Math.min(16, (contentToShow).split("\n").length + 2)}
                    />
                  </div>
                )}
              </div>
            );
          })}

        </div>
      </Block>
    </div>
  );
}

/** Per-agent plugin allowlist (ADR-0015 stage 2). Lists the profile's enabled
 * plugins; each toggle includes/excludes that plugin for this agent. An
 * unconfigured agent (pluginIds === null) shows every plugin enabled and is
 * frozen into an explicit list on the first toggle. */
function EdPlugins({
  pluginIds,
  onChange,
}: {
  pluginIds: string[] | null;
  onChange: (ids: string[]) => void;
}) {
  const apiClient = useApiClient();
  const [all, setAll] = useState<Plugin[] | null>(null);

  useEffect(() => {
    if (!apiClient) {return;}
    let cancelled = false;
    pluginsApi
      .list(apiClient)
      .then((resp) => {
        if (!cancelled) {setAll(resp.items.filter((p) => p.enabled && p.error === null));}
      })
      .catch(() => {
        if (!cancelled) {setAll([]);}
      });
    return () => {
      cancelled = true;
    };
  }, [apiClient]);

  if (all === null) {
    return (
      <Block title="插件" sub="选择该智能体可用的插件。">
        <p className="ed2-block-sub">加载插件…</p>
      </Block>
    );
  }
  if (all.length === 0) {
    return (
      <Block title="插件" sub="选择该智能体可用的插件。">
        <p className="ed2-block-sub">
          暂无已启用的插件。在「插件」页安装或启用插件后,再回来为该智能体配置。
        </p>
      </Block>
    );
  }

  // null (unconfigured) renders as "all enabled"; the first toggle freezes that
  // visual全选 into an explicit allowlist.
  const effective = pluginIds ?? all.map((p) => p.id);
  const toggle = (id: string) => {
    const next = effective.includes(id)
      ? effective.filter((x) => x !== id)
      : [...effective, id];
    onChange(next);
  };

  return (
    <Block
      title="插件"
      sub="选择该智能体可用的插件;未配置时默认全部启用。启用的插件会把它的技能 / MCP / 提示词提供给该智能体。"
    >
      {all.map((p) => (
        <FormRow key={p.id} label={p.name} hint={p.description || undefined}>
          <Toggle checked={effective.includes(p.id)} onChange={() => toggle(p.id)} />
        </FormRow>
      ))}
    </Block>
  );
}

// ---- main editor modal ----

export function EditorModal({ onNav, agentId, triggerRef }: EditorModalProps) {
  const apiClient = useApiClient();
  const [tab, setTab] = useState<EdTab>("identity");
  const fallbackTriggerRef = useRef<HTMLElement>(null);
  const effectiveTriggerRef = triggerRef ?? fallbackTriggerRef;
  // Modal resolves its portal target during render. On the first shell mount,
  // `.app-window` / `.content` may be committed in the same pass as the editor,
  // so this single re-tick lets Modal resolve the host on the next render.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  // DEMO defaults (unchanged values — preserves no-client/no-id fidelity)
  const [name, setName] = useState(() => !agentId ? "" : "研发协作员");
  const [intro, setIntro] = useState(() => !agentId ? "" : "帮你阅读代码库、写补丁、跑回归测试。");
  const [avatar, setAvatar] = useState("glasses");
  const [persona, setPersona] = useState(() =>
    !agentId
      ? ""
      : "你是 Vulture 的研发协作员。\n- 先读代码再下结论，不知道就说不知道。\n- 写 patch 之前先口述你打算改哪几处，等用户确认。\n- 中文为主，代码标识符保持英文。",
  );
  const [tone, setTone] = useState("严谨");
  const [model, setModel] = useState("claude-sonnet-4.5");
  const [live, setLive] = useState<AgentDto | null>(null);
  const [skillBindings, setSkillBindings] = useState<AgentSkillBinding[]>([]);
  // Per-agent plugin allowlist (null = unconfigured ⇒ inherit every enabled plugin).
  const [pluginIds, setPluginIds] = useState<string[] | null>(null);
  // 工具范围(D-01):preset 默认 general;勾选集 = (baseline ∪ include) − exclude。
  const [toolPreset, setToolPreset] = useState("general");
  const [toolChecked, setToolChecked] = useState<Set<string>>(() =>
    presetBaseline("general", BUILTIN_TOOL_NAMES, SAFE_TOOL_NAMES),
  );

  // 切 preset 时重算 baseline 并把勾选集重置为新 baseline(immutable:新建 Set)。
  const handlePresetChange = useCallback((next: string) => {
    setToolPreset(next);
    setToolChecked(presetBaseline(next, BUILTIN_TOOL_NAMES, SAFE_TOOL_NAMES));
  }, []);

  // 逐项开关:在不可变前提下增删一个工具名。
  const toggleTool = useCallback((name: string) => {
    setToolChecked((prev) => {
      const next = new Set(prev);
      if (next.has(name)) {next.delete(name);}
      else {next.add(name);}
      return next;
    });
  }, []);

  // READ path: fetch real agent when both apiClient + agentId present
  useEffect(() => {
    if (!agentId) {
      setName("");
      setIntro("");
      setPersona("");
      setAvatar("glasses");
      setTone("严谨");
      setModel("claude-sonnet-4.5");
      setLive(null);
      setSkillBindings([]);
      setPluginIds(null);
      setToolPreset("general");
      setToolChecked(presetBaseline("general", BUILTIN_TOOL_NAMES, SAFE_TOOL_NAMES));
      return;
    }
    if (!apiClient) {return;}
    let cancelled = false;
    agentsApi.get(apiClient, agentId).then((dto) => {
      if (cancelled) {return;}
      setLive(dto);
      setName(dto.name);
      setIntro(dto.description);
      setAvatar(dto.avatar ?? "glasses");
      setPersona(dto.instructions);
      setTone(dto.tone ? (TONE_ZH[dto.tone] ?? "严谨") : "严谨");
      setModel(dto.model);
      setSkillBindings(dto.skills ?? []);
      setPluginIds(dto.plugins ?? null);
      // 工具范围回填:用存储的 preset + include/exclude 解析初始勾选集(initialChecked)。
      const loadedPreset = dto.toolPreset || "general";
      setToolPreset(loadedPreset);
      setToolChecked(
        initialChecked(
          loadedPreset,
          dto.toolInclude ?? [],
          dto.toolExclude ?? [],
          BUILTIN_TOOL_NAMES,
          SAFE_TOOL_NAMES,
        ),
      );
    }).catch((err) => {
      if (!cancelled) {console.error("[EditorModal] failed to load agent:", err);}
      // 失败保持 DEMO 初值（与 PageAgents 回退一致）
    });
    return () => { cancelled = true; };
  }, [apiClient, agentId]);

  const handleSave = async () => {
    if (!apiClient) {
      toast.info("非持久化客户端，暂不支持保存");
      return;
    }
    if (!name.trim()) {
      toast.error("名字为必填项，请输入智能体名字");
      return;
    }
    if (!persona.trim()) {
      toast.error("人格为必填项，请输入系统提示词");
      return;
    }

    const mappedTone = TONE_EN[tone] || "rigorous";
    
    let generatedId = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    if (!generatedId) {
      generatedId = "agent-" + Math.floor(1000 + Math.random() * 9000);
    }

    // 工具范围:把当前勾选集对 preset baseline 求差,得到最小 include/exclude。
    const { toolInclude, toolExclude } = checklistToIncludeExclude(
      toolChecked,
      presetBaseline(toolPreset, BUILTIN_TOOL_NAMES, SAFE_TOOL_NAMES),
    );

    const dto: SaveAgentRequest = {
      id: agentId || generatedId,
      name: name.trim(),
      description: intro.trim(),
      model,
      reasoning: live?.reasoning || "medium",
      tools: live?.tools || ["fs", "git", "sh"],
      toolPreset,
      toolInclude,
      toolExclude,
      workers: live?.workers || [],
      skills: skillBindings,
      plugins: pluginIds,
      instructions: persona.trim(),
      avatar,
      tone: mappedTone,
      // Preserve server thinking when editing; no editor UI to change it.
      ...(live?.thinking
        ? {
            thinking:
              live.thinking === true
                ? ("xhigh" as const)
                : live.thinking,
          }
        : {}),
    };

    try {
      if (agentId) {
        const updated = await agentsApi.save(apiClient, agentId, dto);
        setLive(updated);
        toast.success("智能体保存成功");
        onNav("agents");
      } else {
        const created = await agentsApi.create(apiClient, dto);
        setLive(created);
        toast.success("智能体创建成功");
        onNav("agents");
      }
    } catch (e) {
      console.error("[EditorModal] failed to save agent:", e);
      toast.error(agentId ? "智能体保存失败" : "智能体创建失败");
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {onNav("agents");}
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onNav]);

  return (
    <Modal
      open={true}
      size="large"
      triggerRef={effectiveTriggerRef}
      onClose={() => onNav("agents")}
    >
        {/* slim top bar */}
        <div className="ed2-bar">
          <button className="btn-icon" onClick={() => onNav("agents")} title="关闭">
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
          <span className="ed2-crumb meta-mono">
            智能体 <span className="ed2-crumb-sep">/</span> {name || "新建智能体"}
          </span>
          <div style={{ flex: 1 }} />
          <button
            className="btn btn-primary btn-sm"
            onClick={handleSave}
            title="保存修改"
          >
            保存
          </button>
        </div>

        <div className={"ed2-body" + (tab === "identity" ? " has-preview" : "")}>
          <nav className="ed2-nav" aria-label="编辑器导航">
            {NAV.map(([k, l, d]) => (
              <button
                key={k}
                className={"ed2-nav-item" + (tab === k ? " is-active" : "")}
                onClick={() => setTab(k)}
              >
                <span className="ed2-nav-mark" />
                <div className="ed2-nav-text">
                  <div className="ed2-nav-l">{l}</div>
                  <div className="ed2-nav-d">{d}</div>
                </div>
              </button>
            ))}
            <div className="ed2-nav-foot meta-mono">所有改动会在保存后立即生效</div>
          </nav>

          <main className="ed2-main">
            {tab === "identity" && (
              <EdIdentity
                name={name}
                setName={setName}
                avatar={avatar}
                setAvatar={setAvatar}
                persona={persona}
                setPersona={setPersona}
                tone={tone}
                setTone={setTone}
                model={model}
                onSelectModel={setModel}
              />
            )}
            {tab === "tools" && (
              <EdTools
                preset={toolPreset}
                setPreset={handlePresetChange}
                checked={toolChecked}
                toggleTool={toggleTool}
              />
            )}
            {tab === "skills" && (
              <EdSkills
                bindings={skillBindings}
                onBindingsChange={setSkillBindings}
              />
            )}
            {tab === "plugins" && (
              <EdPlugins pluginIds={pluginIds} onChange={setPluginIds} />
            )}
            {tab === "files" && <EdFiles live={live} apiClient={apiClient} agentId={agentId} />}
          </main>

          {tab === "identity" && (
            <aside className="ed2-preview" aria-label="预览">
              <div className="ed2-preview-label meta-mono">预览</div>
              <div className="ed2-preview-card">
                <div className="ed2-preview-avatar">
                  <PixelAvatar id={avatar} size={88} ring />
                </div>
                <div className="ed2-preview-name">{name || "未命名智能体"}</div>
                <div className="ed2-preview-quote">
                  "{intro || "一句话描述这个智能体能做什么。"}"
                </div>
                <div className="ed2-preview-meta meta-mono">
                  <span className="chip chip-success">
                    <span className="chip-dot" />
                    已发布
                  </span>
                  <span>·</span>
                  <span>{tone}</span>
                </div>
                <div className="ed2-preview-divider" />
                <dl className="ed2-preview-stats">
                  <div>
                    <dt>模型</dt>
                    <dd className="meta-mono">{model}</dd>
                  </div>
                  <div>
                    <dt>System prompt</dt>
                    <dd className="meta-mono">{persona.length} 字</dd>
                  </div>
                  <div>
                    <dt>上次编辑</dt>
                    <dd className="meta-mono">3 天前 · v1.4</dd>
                  </div>
                </dl>
              </div>
            </aside>
          )}
        </div>
    </Modal>
  );
}
