/**
 * PageSkills — Skills page (upload-only, NO create-skill UI).
 * Ported from .design-handoff/project/shared/pages-rest.jsx PageSkills.
 *
 * Design constraints:
 *   - Upload affordance only; NO "创建技能" / "新建技能" button.
 *   - Detail modal rendered inside content area (Path A) — no createPortal.
 *   - Supports ?fidelity=skill-upload-modal URL param for harness capture.
 *
 * Wired to real /v1/skills in S11a-1. Falls back to SKILL_DATA when no apiClient.
 */

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { NavId } from "../shell/Sidebar";
import { skillsApi } from "../api/skills";
import { useApiClient, useBootstrap } from "../runtime/RuntimeProvider";
import {
  buildCategoryTabs,
  filterRows,
  formatApiError,
  getApiErrorCode,
  liveItemToRow,
  resolveCatalogUninstallName,
  type SkillRow,
} from "./pageSkillsAdapter";

type SkillEntry = SkillRow & { author?: string };

const SKILL_DATA: SkillEntry[] = [
  { id: "read_pdf",      cat: "doc",    name: "read_pdf",      catalogDirName: "read_pdf",      desc: "把 PDF 内容解析为 Markdown，保留标题与表格结构。",          scope: "内置", source: "builtin", uses: 24, updated: "2 天前",  hue: "oklch(0.62 0.16 268)" },
  { id: "export_pptx",  cat: "doc",    name: "export_pptx",   catalogDirName: "export_pptx",   desc: "从 deck-stage HTML 导出可编辑的 PowerPoint。",               scope: "内置", source: "builtin", uses: 8,  updated: "上周",     hue: "oklch(0.6 0.18 50)" },
  { id: "design_review",cat: "design", name: "design_review",  catalogDirName: "design_review",  desc: "截图对比 Figma 规范，出 diff 报告并标注间距色彩偏差。",      scope: "团队", source: "workspace", uses: 3,  updated: "昨天",     hue: "oklch(0.65 0.18 350)", author: "@lin" },
  { id: "release_notes",cat: "dev",    name: "release_notes",  catalogDirName: "release_notes",  desc: "从 git log 起草发布说明，按类型分组。",                      scope: "私有", source: "profile", uses: 12, updated: "4 天前",   hue: "oklch(0.6 0.16 145)" },
  { id: "fetch_jira",   cat: "dev",    name: "fetch_jira",     catalogDirName: "fetch_jira",     desc: "查询 JQL，把结果整理成表格。",                               scope: "团队", source: "workspace", uses: 7,  updated: "3 天前",   hue: "oklch(0.6 0.16 145)", author: "@kai" },
  { id: "transcribe",   cat: "media",  name: "transcribe",     catalogDirName: "transcribe",     desc: "把音频文件转写成带时间戳的字幕。",                           scope: "内置", source: "builtin", uses: 19, updated: "1 周前",   hue: "oklch(0.62 0.18 290)" },
  { id: "ocr_image",    cat: "media",  name: "ocr_image",      catalogDirName: "ocr_image",      desc: "从图片中抽出文字，中英混排支持。",                           scope: "内置", source: "builtin", uses: 31, updated: "1 周前",   hue: "oklch(0.62 0.18 290)" },
  { id: "web_summary",  cat: "doc",    name: "web_summary",    catalogDirName: "web_summary",    desc: "抓取 URL 并生成结构化摘要。",                                scope: "私有", source: "profile", uses: 42, updated: "今天",     hue: "oklch(0.62 0.16 268)" },
  { id: "sql_explorer", cat: "data",   name: "sql_explorer",   catalogDirName: "sql_explorer",   desc: "安全只读地探索数据库结构并出查询。",                         scope: "团队", source: "workspace", uses: 5,  updated: "2 周前",   hue: "oklch(0.6 0.14 200)", author: "@mei" },
  { id: "csv_pivot",    cat: "data",   name: "csv_pivot",      catalogDirName: "csv_pivot",      desc: "对 CSV 做透视与聚合，输出 Markdown 表。",                    scope: "内置", source: "builtin", uses: 14, updated: "1 周前",   hue: "oklch(0.6 0.14 200)" },
];

// Demo-only: category tabs (used when falling back to SKILL_DATA)
const SKILL_CATS = [
  { id: "all",    label: "全部" },
  { id: "doc",    label: "文档" },
  { id: "design", label: "设计" },
  { id: "dev",    label: "开发" },
  { id: "media",  label: "多媒体" },
  { id: "data",   label: "数据" },
] as const;

// Live-only: SkillListItemSchema has no category — collapse to "全部" only.
// Fake tabs (文档/设计/开发/多媒体/数据) render 0 items against real DTO; remove them.
const SKILL_CATS_LIVE = [
  { id: "all", label: "全部" },
] as const;

type CatId = string;

// ——— Markdown helpers (inline renderer for **bold** and `code`) ———

type InlineNode = string | { kind: "bold"; text: string } | { kind: "code"; text: string };

function parseInline(text: string): InlineNode[] {
  const out: InlineNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {out.push(text.slice(last, m.index));}
    const tok = m[0];
    if (tok.startsWith("**")) {out.push({ kind: "bold", text: tok.slice(2, -2) });}
    else {out.push({ kind: "code", text: tok.slice(1, -1) });}
    last = re.lastIndex;
  }
  if (last < text.length) {out.push(text.slice(last));}
  return out;
}

function renderInline(text: string) {
  return parseInline(text).map((node, i) => {
    if (typeof node === "string") {return node;}
    if (node.kind === "bold") {return <strong key={i}>{node.text}</strong>;}
    return <code key={i} className="md-code">{node.text}</code>;
  });
}

type MarkdownBlock =
  | { kind: "h2"; text: string }
  | { kind: "p"; text: string }
  | { kind: "quote"; text: string }
  | { kind: "ol"; items: string[] }
  | { kind: "ul"; items: string[] };

function parseMarkdown(src: string): MarkdownBlock[] {
  const lines = src.split("\n");
  const blocks: MarkdownBlock[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (line.startsWith("## ")) {
      blocks.push({ kind: "h2", text: line.slice(3) });
      i++;
    } else if (line.startsWith("> ")) {
      const buf: string[] = [];
      while (i < lines.length && lines[i].startsWith("> ")) { buf.push(lines[i].slice(2)); i++; }
      blocks.push({ kind: "quote", text: buf.join(" ") });
    } else if (/^\d+\.\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s/, ""));
        i++;
      }
      blocks.push({ kind: "ol", items });
    } else if (/^[-*]\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s/.test(lines[i])) {
        items.push(lines[i].replace(/^[-*]\s/, ""));
        i++;
      }
      blocks.push({ kind: "ul", items });
    } else {
      const buf = [line];
      i++;
      while (i < lines.length && lines[i].trim() && !/^(##\s|>\s|[-*]\s|\d+\.\s)/.test(lines[i])) {
        buf.push(lines[i]); i++;
      }
      blocks.push({ kind: "p", text: buf.join(" ") });
    }
  }
  return blocks;
}

function RenderMarkdown({ src }: { src: string }) {
  const blocks = parseMarkdown(src);
  return (
    <>
      {blocks.map((b, idx) => {
        if (b.kind === "h2")    {return <div key={idx} className="md-h2">{renderInline(b.text)}</div>;}
        if (b.kind === "p")     {return <p   key={idx} className="md-p">{renderInline(b.text)}</p>;}
        if (b.kind === "quote") {return <blockquote key={idx} className="md-quote">{renderInline(b.text)}</blockquote>;}
        if (b.kind === "ol")    {return (
          <ol key={idx} className="md-ol">
            {b.items.map((t, j) => <li key={j}>{renderInline(t)}</li>)}
          </ol>
        );}
        if (b.kind === "ul")    {return (
          <ul key={idx} className="md-ul">
            {b.items.map((t, j) => <li key={j}>{renderInline(t)}</li>)}
          </ul>
        );}
        return null;
      })}
    </>
  );
}

// ——— Skill SKILL.md content ———

interface SkillMd {
  frontmatter: [string, string][];
  body: string;
}

const BODY_MAP: Record<string, string> = {
  read_pdf: `## 何时使用

当用户附带 PDF，或在对话中明确要求解析 PDF 文件时触发。优先用本技能而不是直接读取二进制。

## 工作流程

1. 用 \`pdfjs\` 抽取每一页的文本与表格结构
2. 标题级别由字号 + 加粗判定
3. 表格用 markdown 管道形式输出
4. 图片提取为附件，占位插入 \`![](page-N-fig-M)\`

## 注意事项

- 扫描件 PDF 会自动回退到 OCR（\`transcribe\` 技能）
- 超过 200 页时先和用户确认
- **不要**直接把整份 PDF 喂给模型，先按章节切分`,

  export_pptx: `## 何时使用

用户在编辑 deck-stage HTML 后想拿到可编辑的 \`.pptx\`。

## 工作流程

1. 遍历每个 \`<section>\` 作为一张幻灯片
2. 文本框、图片、形状映射到 PowerPoint 原生对象
3. 字体回退按 \`font-swaps\` 表替换
4. 校验插槽 size 与位置

## 注意事项

- 渐变与滤镜会被光栅化
- 自定义字体若未提供回退，会落到 **Calibri**`,

  design_review: `## 何时使用

把实现截图与 Figma 规范并排对比，标注偏差。

## 工作流程

1. 拉取 Figma 节点的 bounding box 与色板
2. 在实现截图上画出对应像素位
3. 计算颜色差（\`ΔE\`）与间距差
4. 偏差 > **2px** 或 \`ΔE > 3\` 列入报告

## 输出

- 一份带标注的对比图
- 一个 JSON 形式的 diff 报告`,
};

function getSkillMd(s: SkillEntry): SkillMd {
  const body = BODY_MAP[s.id] ?? `## 何时使用

${s.desc}

## 工作流程

1. 收集必要的输入参数
2. 调用对应工具完成核心工作
3. 把结果整理成结构化输出回给用户

## 示例

在对话里直接调用：\`/${s.name} <参数>\``;

  return {
    frontmatter: [
      ["name", s.name],
      ["category", s.cat],
      ["trigger", "auto + manual"],
      ["command", "/" + s.name],
    ],
    body,
  };
}

// ——— Skill detail modal (Path A: rendered in content area, not portal) ———

interface SkillDetailModalProps {
  skill: SkillEntry | null;
  onClose: () => void;
  canUninstall: boolean;
  uninstallHint?: string;
  onRequestUninstall: () => void;
  detailBody?: string | null;
}

function SkillDetailModal({
  skill,
  onClose,
  canUninstall,
  uninstallHint,
  onRequestUninstall,
  detailBody,
}: SkillDetailModalProps) {
  if (!skill) {return null;}
  const md = detailBody
    ? { frontmatter: [["name", skill.name], ["category", skill.cat]] as [string, string][], body: detailBody }
    : getSkillMd(skill);
  return (
    <>
      <div className="amod-scrim" onClick={onClose} />
      <div className="amod amod-skill" role="dialog" aria-modal="true">
        <header className="pdraw-h">
          <div className="pdraw-h-mark" style={{ background: "var(--fill-1)", color: skill.hue }}>
            <span className="meta-mono" style={{ fontSize: 18, fontWeight: 700 }}>/</span>
          </div>
          <div className="pdraw-h-text">
            <div className="pdraw-h-name">
              <span className="meta-mono">{skill.name}</span>
              <span className="set2-auth-tag meta-mono">{skill.cat}</span>
            </div>
            <div className="pdraw-h-sub">{skill.desc}</div>
          </div>
          <button className="btn-icon" onClick={onClose} title="关闭(Esc)" aria-label="关闭">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M3 3l10 10M13 3L3 13"/>
            </svg>
          </button>
        </header>
        <div className="pdraw-body">
          <section className="pdraw-section">
            <div className="pdraw-section-h">
              <div>
                <h4 className="pdraw-section-title">SKILL.md</h4>
                <p className="pdraw-section-sub meta-mono">.vulture/skills/{skill.name}/SKILL.md</p>
              </div>
            </div>
            <div className="pdraw-section-body">
              <div className="md-body">
                <div className="md-frontmatter">
                  {md.frontmatter.map(([k, v]) => (
                    <div key={k} className="md-fm-row">
                      <span className="md-fm-key meta-mono">{k}</span>
                      <span className="md-fm-val meta-mono">{v}</span>
                    </div>
                  ))}
                </div>
                <div className="md-content">
                  <RenderMarkdown src={md.body} />
                </div>
              </div>
            </div>
          </section>
        </div>
        <footer className="pdraw-foot skill-detail-foot">
          {canUninstall ? (
            <button type="button" className="btn btn-sm pdraw-danger" onClick={onRequestUninstall}>
              卸载
            </button>
          ) : (
            <span className="skill-uninstall-hint">{uninstallHint ?? "该技能无法从此处卸载"}</span>
          )}
          <div style={{ flex: 1 }}/>
          <button type="button" className="btn btn-sm" onClick={onClose}>关闭</button>
        </footer>
      </div>
    </>
  );
}

interface UrlInstallModalProps {
  open: boolean;
  url: string;
  busy: boolean;
  onUrlChange: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}

interface UninstallConfirmModalProps {
  skill: SkillEntry;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

function UninstallConfirmModal({ skill, busy, onClose, onConfirm }: UninstallConfirmModalProps) {
  return (
    <>
      <div className="amod-scrim" onClick={busy ? undefined : onClose} style={{ zIndex: 52 }} />
      <div
        className="amod amod-url-install amod-uninstall-confirm"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="uninstall-confirm-title"
        style={{ zIndex: 53 }}
      >
        <header className="pdraw-h pdraw-h-add">
          <div className="pdraw-h-mark url-install-mark skill-uninstall-mark" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M3 6h18"/>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>
              <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
            </svg>
          </div>
          <div className="pdraw-h-text">
            <div className="pdraw-h-name" id="uninstall-confirm-title">确认卸载</div>
            <div className="pdraw-h-sub">
              将移除技能包 <span className="meta-mono">{skill.name}</span>
            </div>
          </div>
          <button className="btn-icon" onClick={onClose} title="关闭" aria-label="关闭" disabled={busy}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M3 3l10 10M13 3L3 13"/>
            </svg>
          </button>
        </header>
        <div className="pdraw-body">
          <p className="skill-uninstall-copy">
            卸载后技能目录会归档，列表中不再显示；已固定到对话的技能 Pin 将失效。此操作不可从本页恢复。
          </p>
        </div>
        <footer className="pdraw-foot url-install-foot">
          <button type="button" className="btn btn-sm" onClick={onClose} disabled={busy}>
            取消
          </button>
          <div style={{ flex: 1 }}/>
          <button type="button" className="btn btn-sm pdraw-danger" onClick={onConfirm} disabled={busy}>
            {busy ? (
              <>
                <span className="amod-spin" aria-hidden="true"/>
                卸载中…
              </>
            ) : (
              "确认卸载"
            )}
          </button>
        </footer>
      </div>
    </>
  );
}

function UrlInstallModal({ open, url, busy, onUrlChange, onClose, onSubmit }: UrlInstallModalProps) {
  if (!open) {return null;}
  return (
    <>
      <div className="amod-scrim" onClick={busy ? undefined : onClose} />
      <div className="amod amod-url-install" role="dialog" aria-modal="true" aria-labelledby="url-install-title">
        <header className="pdraw-h pdraw-h-add">
          <div className="pdraw-h-mark url-install-mark" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
            </svg>
          </div>
          <div className="pdraw-h-text">
            <div className="pdraw-h-name" id="url-install-title">URL 安装技能</div>
            <div className="pdraw-h-sub">从公网地址下载并安装技能包</div>
          </div>
          <button className="btn-icon" onClick={onClose} title="关闭" aria-label="关闭" disabled={busy}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M3 3l10 10M13 3L3 13"/>
            </svg>
          </button>
        </header>
        <div className="pdraw-body">
          <section className="pdraw-section url-install-section">
            <div className="pdraw-section-h">
              <div>
                <h4 className="pdraw-section-title">远程地址</h4>
                <p className="pdraw-section-sub">粘贴可直链下载的 HTTPS 包地址</p>
              </div>
            </div>
            <div className="pdraw-section-body url-install-fields">
              <label className="url-install-field">
                <span className="url-install-label">技能包 URL</span>
                <input
                  className="input meta-mono url-install-input"
                  type="url"
                  inputMode="url"
                  value={url}
                  onChange={(e) => onUrlChange(e.target.value)}
                  placeholder="https://example.com/my-skill.zip"
                  spellCheck={false}
                  autoFocus
                  disabled={busy}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && url.trim() && !busy) {
                      e.preventDefault();
                      onSubmit();
                    }
                  }}
                />
              </label>
              <ul className="url-install-notes" aria-label="安装要求">
                <li>须为 <span className="meta-mono">HTTPS</span> 直链，支持 <span className="meta-mono">.zip</span> 或 <span className="meta-mono">.tar.gz</span></li>
                <li>压缩包内须包含 <span className="meta-mono">SKILL.md</span></li>
                <li>单包不超过 10MB；GitHub 仓库页链接无效</li>
              </ul>
            </div>
          </section>
        </div>
        <footer className="pdraw-foot url-install-foot">
          <button type="button" className="btn btn-sm" onClick={onClose} disabled={busy}>
            取消
          </button>
          <div style={{ flex: 1 }}/>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onSubmit}
            disabled={busy || !url.trim()}
          >
            {busy ? (
              <>
                <span className="amod-spin" aria-hidden="true"/>
                安装中…
              </>
            ) : (
              "开始安装"
            )}
          </button>
        </footer>
      </div>
    </>
  );
}

// ——— Page component ———

/** Read ?fidelity param from URL (dev-only harness state driving). */
function getFidelityState(): string | null {
  try {
    return new URLSearchParams(window.location.search).get("fidelity");
  } catch {
    return null;
  }
}

interface PageSkillsProps {
  onNav: (id: NavId | "settings") => void;
  /** Omit page title when rendered inside PagePlugins skills tab. */
  embedded?: boolean;
}

export function PageSkills({ onNav: _onNav, embedded = false }: PageSkillsProps) {
  const apiClient = useApiClient();
  const { bootstrapped } = useBootstrap();
  const [cat, setCat] = useState<CatId>("all");
  const [liveData, setLiveData] = useState<SkillEntry[] | null>(null);
  const [categoryTabs, setCategoryTabs] = useState<{ id: string; label: string }[]>([
    { id: "all", label: "全部" },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [installMsg, setInstallMsg] = useState<string | null>(null);
  const [detailBody, setDetailBody] = useState<string | null>(null);
  const [urlInstallOpen, setUrlInstallOpen] = useState(false);
  const [urlInstallDraft, setUrlInstallDraft] = useState("");
  const [urlInstallBusy, setUrlInstallBusy] = useState(false);
  const [catalogInstalledNames, setCatalogInstalledNames] = useState<Set<string>>(() => new Set());
  const [uninstallTarget, setUninstallTarget] = useState<SkillEntry | null>(null);
  const [uninstallBusy, setUninstallBusy] = useState(false);

  // Harness: open modal for skill-upload-modal fidelity state
  const fidelityState = getFidelityState();
  const initialOpen = fidelityState === "skill-upload-modal" ? SKILL_DATA[0] : null;
  const [open, setOpen] = useState<SkillEntry | null>(initialOpen);

  const fileRef = useRef<HTMLInputElement>(null);

  const reload = () => {
    if (!apiClient || !bootstrapped) {return;}
    setError(null);
    Promise.all([
      skillsApi.list(apiClient),
      skillsApi.listCatalogCategories(apiClient).catch(() => ({ items: [] })),
      skillsApi.listCatalog(apiClient).catch(() => ({ items: [] })),
    ])
      .then(([resp, cats, catalog]) => {
        const rows = resp.items.map(liveItemToRow);
        setLiveData(rows);
        setCategoryTabs(buildCategoryTabs(rows, cats.items));
        setCatalogInstalledNames(
          new Set(catalog.items.filter((e) => e.installed).map((e) => e.name)),
        );
      })
      .catch((err) => {
        setError(formatApiError(err));
      });
  };

  useEffect(() => {
    reload();
  }, [apiClient, bootstrapped]);

  useEffect(() => {
    if (!open || !apiClient || liveData === null) {
      setDetailBody(null);
      return;
    }
    const row = liveData.find((s) => s.id === open.id);
    if (!row) {return;}
    skillsApi
      .detail(apiClient, row.source, row.name)
      .then((d) => setDetailBody(d.body))
      .catch(() => setDetailBody(null));
  }, [open, apiClient, liveData]);

  const data = liveData ?? SKILL_DATA;
  const activeCats = liveData !== null ? categoryTabs : SKILL_CATS;
  const list = liveData !== null ? filterRows(data, cat, "") : data.filter(
    (s) => cat === "all" || s.cat === cat,
  );

  const handleUpload = async (file: File) => {
    if (!apiClient) {return;}
    setError(null);
    const base = file.name.replace(/\.zip$/i, "") || "uploaded-skill";
    try {
      await skillsApi.uploadCatalogZip(apiClient, file, base);
      reload();
    } catch (err) {
      setError(formatApiError(err));
    }
  };

  const canUninstallSkill = (skill: SkillEntry): boolean =>
    liveData !== null && resolveCatalogUninstallName(skill, catalogInstalledNames) !== null;

  const uninstallHintFor = (skill: SkillEntry): string => {
    if (liveData === null) {return "连接网关后可卸载已安装的技能包";}
    if (skill.source === "builtin") {return "内置技能无法卸载";}
    if (resolveCatalogUninstallName(skill, catalogInstalledNames) !== null) {return "";}
    if (skill.catalogDirName !== skill.name) {
      return (
        `列表名「${skill.name}」来自 SKILL.md，安装文件夹为「${skill.catalogDirName}」。` +
        "本页仅可卸载通过「上传技能」或「URL 安装」且仍在安装目录中的技能包。"
      );
    }
    return "仅可卸载通过本页「上传技能」或「URL 安装」装入的技能；其它方式放入的技能请手动删除 profile 下 skills 对应文件夹。";
  };

  const requestUninstall = (skill: SkillEntry) => {
    if (!apiClient) {
      const msg = "网关未就绪，请稍后重试";
      setError(msg);
      toast.error(msg);
      return;
    }
    if (!canUninstallSkill(skill)) {
      const msg = uninstallHintFor(skill);
      setError(msg);
      toast.info(msg);
      return;
    }
    setError(null);
    setUninstallTarget(skill);
  };

  const confirmUninstall = async () => {
    if (!uninstallTarget || !apiClient) {return;}
    const catalogName = resolveCatalogUninstallName(uninstallTarget, catalogInstalledNames);
    if (!catalogName) {
      const msg = uninstallHintFor(uninstallTarget);
      setError(msg);
      toast.info(msg);
      setUninstallTarget(null);
      return;
    }
    setUninstallBusy(true);
    setError(null);
    try {
      await skillsApi.uninstallCatalogEntry(apiClient, catalogName);
      toast.success(`已卸载 ${uninstallTarget.name}`);
      setUninstallTarget(null);
      setOpen(null);
      reload();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setUninstallBusy(false);
    }
  };

  const openUrlInstall = () => {
    setError(null);
    setUrlInstallDraft("");
    setUrlInstallOpen(true);
  };

  const submitUrlInstall = async () => {
    const url = urlInstallDraft.trim();
    if (!url) {
      setError("请输入技能包 URL");
      return;
    }
    if (!apiClient) {
      setError("网关未就绪，请稍后重试");
      return;
    }
    setUrlInstallBusy(true);
    setInstallMsg("正在安装…");
    setError(null);
    try {
      const res = await skillsApi.installFromUrl(apiClient, { url, async: true });
      if ("jobId" in res && res.jobId) {
        const ac = new AbortController();
        for await (const evt of skillsApi.streamInstallJobEvents(apiClient, res.jobId, ac.signal)) {
          setInstallMsg(`${evt.phase} ${evt.percent ?? ""}% ${evt.status}`);
          if (evt.status === "completed" || evt.status === "failed" || evt.status === "cancelled") {
            break;
          }
        }
      }
      setUrlInstallOpen(false);
      setUrlInstallDraft("");
      reload();
      setInstallMsg(null);
    } catch (err) {
      setInstallMsg(null);
      const code = getApiErrorCode(err);
      setError(code === "skill_catalog.remote_rate_limited" ? "远程安装被限流，请稍后重试" : formatApiError(err));
    } finally {
      setUrlInstallBusy(false);
    }
  };

  const uploadActions = (
    <>
      <input
        ref={fileRef}
        type="file"
        accept=".zip,application/zip"
        style={{ display: "none" }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {void handleUpload(f);}
          e.target.value = "";
        }}
      />
      <button type="button" className="btn btn-sm" onClick={openUrlInstall}>
        URL 安装
      </button>
      <button
        type="button"
        className="btn btn-primary btn-sm"
        onClick={() => fileRef.current?.click()}
      >
        <svg className="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M12 5v14M5 12h14"/>
        </svg>
        上传技能
      </button>
    </>
  );

  return (
    <div className={"skills-page" + (embedded ? " skills-page-embedded" : "")}>
      {embedded ? (
        <div className="skills-page-toolbar">
          <p className="page-sub skills-page-embedded-sub">
            可在对话里通过 /skill 触发的可复用动作。可以上传技能包（zip）或文件夹。
          </p>
          <div className="page-header-actions">{uploadActions}</div>
        </div>
      ) : (
        <div className="page-header skills-page-header">
          <div className="page-header-main">
            <h1 className="page-title">技能</h1>
            <p className="page-sub">可在对话里通过 /skill 触发的可复用动作。可以上传一个技能包(zip)或文件夹。</p>
          </div>
          <div className="page-header-actions">{uploadActions}</div>
        </div>
      )}

      {error && (
        <p className="skills-page-banner skills-page-banner-error" role="alert">
          {error}
        </p>
      )}
      {installMsg && (
        <p className="skills-page-banner">{installMsg}</p>
      )}

      <div className="conn-tabs" role="tablist">
        {activeCats.map((c) => {
          const n = c.id === "all" ? data.length : data.filter((x) => x.cat === c.id).length;
          return (
            <button
              key={c.id}
              role="tab"
              className={"conn-tab" + (cat === c.id ? " is-active" : "")}
              onClick={() => setCat(c.id)}
            >
              {c.label}
              <span className="conn-tab-n">{n}</span>
            </button>
          );
        })}
      </div>

      <div className="skill-list">
        {list.map((s) => (
          <div
            key={s.id}
            className="skill-row"
            role="button"
            tabIndex={0}
            onClick={() => setOpen(s)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setOpen(s);
              }
            }}
          >
            <div className="skill-row-glyph" style={{ color: s.hue }}>
              <span className="meta-mono">/</span>
            </div>
            <div className="skill-row-main">
              <div className="skill-row-head">
                <span className="skill-row-name meta-mono">{s.name}</span>
                <span className="skill-row-cat meta-mono">{s.scope}</span>
              </div>
              <div className="skill-row-desc">{s.desc}</div>
            </div>
            <button
              type="button"
              className={
                "skill-row-uninstall" + (liveData && !canUninstallSkill(s) ? " is-muted" : "")
              }
              onClick={(e) => {
                e.stopPropagation();
                requestUninstall(s);
              }}
              aria-label={"卸载 " + s.name}
            >
              卸载
            </button>
          </div>
        ))}
      </div>

      <SkillDetailModal
        skill={open}
        onClose={() => setOpen(null)}
        canUninstall={open ? canUninstallSkill(open) : false}
        uninstallHint={open ? uninstallHintFor(open) : undefined}
        onRequestUninstall={() => {
          if (open) {requestUninstall(open);}
        }}
        detailBody={detailBody}
      />
      {uninstallTarget && (
        <UninstallConfirmModal
          skill={uninstallTarget}
          busy={uninstallBusy}
          onClose={() => {
            if (!uninstallBusy) {setUninstallTarget(null);}
          }}
          onConfirm={() => void confirmUninstall()}
        />
      )}
      <UrlInstallModal
        open={urlInstallOpen}
        url={urlInstallDraft}
        busy={urlInstallBusy}
        onUrlChange={setUrlInstallDraft}
        onClose={() => {
          if (!urlInstallBusy) {setUrlInstallOpen(false);}
        }}
        onSubmit={() => void submitUrlInstall()}
      />
    </div>
  );
}
