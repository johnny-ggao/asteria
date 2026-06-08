import { useCallback, useEffect, useState, type MouseEvent } from "react";

import { MessageResponse } from "../../components/ai-elements/message";
import { extToLang } from "./extToLang";
import { readFileText } from "./fsApi";
import { SyntaxHighlight } from "./SyntaxHighlight";
import type { FileContent, FileNodeData, FilePreviewState } from "./types";

export const DEMO_PREVIEW_SAMPLES: Record<string, FileContent> = {
  "00-base.css": {
    ext: "CSS",
    lang: "css",
    path: "apps/desktop-ui/src/styles/00-base.css",
    size: "4.2 KB",
    lines: 142,
    body: `/* ────────────────────────────────────────────────
 * desktop-ui · scrollbar baseline
 * macOS overlay style; thin track; hover-reveal thumb
 * ──────────────────────────────────────────────── */
.is-scroll {
  scrollbar-width: thin;
  scrollbar-color: var(--fill-2) transparent;
}
.is-scroll::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}
.is-scroll::-webkit-scrollbar-thumb {
  background: var(--fill-2);
  border-radius: 4px;
  opacity: 0;
  transition: opacity 200ms;
}
.is-scroll:hover::-webkit-scrollbar-thumb,
.is-scroll:focus-within::-webkit-scrollbar-thumb {
  opacity: 0.55;
}`,
  },
  "use-hover-scroll.ts": {
    ext: "TS",
    lang: "ts",
    path: "apps/desktop-ui/src/hooks/use-hover-scroll.ts",
    size: "512 B",
    lines: 18,
    body: `import { useEffect, useRef } from 'react';

export function useHoverScroll<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const on  = () => el.setAttribute('data-scroll-hover', 'on');
    const off = () => el.removeAttribute('data-scroll-hover');

    el.addEventListener('pointerenter', on);
    el.addEventListener('pointerleave', off);
    return () => {
      el.removeEventListener('pointerenter', on);
      el.removeEventListener('pointerleave', off);
    };
  }, []);

  return ref;
}`,
  },
  "CLAUDE.md": {
    ext: "MD",
    lang: "md",
    path: "CLAUDE.md",
    size: "3.4 KB",
    lines: 84,
    body: `# Vulture · 项目说明

## 代码风格
- TypeScript strict mode
- 文件命名 kebab-case · 组件 PascalCase
- CSS 单位优先使用 oklch · 不写 hex

## 目录结构
- apps/desktop-ui — 桌面端 React 主体
- apps/web — 移动 web 适配层
- packages/* — 公用 hooks / 组件 / icons

## 设计语言
- 暖橙 #EB9834 为唯一主色,辅以中性灰
- 圆角 6/8/12 三档
- 卡片默认 0.5px hairline border,不加阴影`,
  },
  "package.json": {
    ext: "JSON",
    lang: "json",
    path: "apps/desktop-ui/package.json",
    size: "986 B",
    lines: 32,
    body: `{
  "name": "@vulture/desktop-ui",
  "version": "0.2.4",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "test:visual": "playwright test --grep visual"
  },
  "dependencies": {
    "react": "18.3.1",
    "react-dom": "18.3.1"
  },
  "devDependencies": {
    "vite": "5.4.1",
    "typescript": "5.4.5",
    "@playwright/test": "1.45.0"
  }
}`,
  },
};

export function buildFallbackPreview(name: string, ext: string | undefined): FileContent {
  return {
    ext: ext || "TXT",
    lang: extToLang(ext),
    path: name,
    size: "— KB",
    lines: "—",
    body: `// ${name}\n// 未生成预览。点击"加载完整内容"查看。`,
  };
}

function reasonLabel(reason: "binary" | "too-large" | "read-failed"): string {
  switch (reason) {
    case "too-large":
      return "大文件 (> 2 MB)";
    case "binary":
      return "二进制内容";
    case "read-failed":
      return "读取失败";
  }
}

function isMarkdownFile(ext?: string, lang?: string): boolean {
  const normalizedExt = (ext ?? "").toUpperCase();
  if (normalizedExt === "MD" || normalizedExt === "MDX") {
    return true;
  }
  const normalizedLang = (lang ?? "").toLowerCase();
  return normalizedLang === "md" || normalizedLang === "markdown" || normalizedLang === "mdx";
}

type PreviewViewMode = "rendered" | "source";

export interface FilePreviewProps {
  file: FileNodeData | null;
  onClose: () => void;
  onAttach?: (file: FileNodeData, content: FileContent) => void;
}

export function FilePreview({
  file,
  onClose,
  onAttach,
}: FilePreviewProps): JSX.Element | null {
  const [previewState, setPreviewState] = useState<FilePreviewState | null>(null);
  const [viewMode, setViewMode] = useState<PreviewViewMode>("source");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  useEffect(() => {
    if (!file) {
      return;
    }

    setViewMode("source");
    let cancelled = false;

    if (!file.absPath) {
      const content =
        DEMO_PREVIEW_SAMPLES[file.name] ?? buildFallbackPreview(file.name, file.ext);
      setPreviewState({ kind: "ready", content });
      if (isMarkdownFile(content.ext, content.lang)) {
        setViewMode("rendered");
      }
      return;
    }

    setPreviewState(null);
    void readFileText(file.absPath).then((result) => {
      if (cancelled) {
        return;
      }
      setPreviewState(result);
      if (result.kind === "ready" && isMarkdownFile(result.content.ext, result.content.lang)) {
        setViewMode("rendered");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [file?.absPath, file?.name, file]);

  const data: FileContent | null =
    previewState?.kind === "ready" ? previewState.content : null;

  const handleScrimClick = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      if (e.target === e.currentTarget) {
        onClose();
      }
    },
    [onClose],
  );

  const unsupportedReason =
    previewState?.kind === "unsupported" ? previewState.reason : null;

  const handleCopy = useCallback(() => {
    if (data) {
      void navigator.clipboard?.writeText(data.body)?.catch(() => {});
    }
  }, [data]);

  const handleAttach = useCallback(() => {
    if (data && file && onAttach) {
      onAttach(file, data);
    }
  }, [data, file, onAttach]);

  if (!file) {
    return null;
  }

  const displayExt =
    data?.ext ??
    (previewState?.kind === "unsupported" ? previewState.ext : undefined) ??
    file.ext ??
    "TXT";
  const displayLines =
    data && data.lines !== "—" ? String(data.lines) : "—";
  const displaySize = data?.size ?? file.meta ?? "— KB";
  const isMarkdown = data != null && isMarkdownFile(displayExt, data.lang);

  return (
    <div className="fp-overlay" onClick={handleScrimClick}>
      <div className="fp-modal">
        <div className="fp-head">
          <span className="fp-ext">{displayExt}</span>
          <span className="fp-name">{file.name}</span>
          <span className="fp-meta meta-mono">
            {displayLines} 行 · {displaySize}
          </span>
          {isMarkdown ? (
            <div className="fp-view-toggle" role="tablist" aria-label="Markdown 视图">
              <button
                type="button"
                role="tab"
                className={"fp-view-btn" + (viewMode === "rendered" ? " is-active" : "")}
                aria-selected={viewMode === "rendered"}
                onClick={() => setViewMode("rendered")}
              >
                预览
              </button>
              <button
                type="button"
                role="tab"
                className={"fp-view-btn" + (viewMode === "source" ? " is-active" : "")}
                aria-selected={viewMode === "source"}
                onClick={() => setViewMode("source")}
              >
                源码
              </button>
            </div>
          ) : null}
          <button className="fp-close" onClick={onClose} title="关闭 (Esc)">
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <path d="M3 3l10 10M13 3 3 13" />
            </svg>
          </button>
        </div>
        <div className="fp-path">
          <svg
            width="11"
            height="11"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M2 4.5a1 1 0 0 1 1-1h3l1.5 1.5H13a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" />
          </svg>
          <span>{data?.path ?? file.absPath ?? file.name}</span>
        </div>
        <div className="fp-body">
          {previewState == null ? (
            <div className="fp-empty">加载中…</div>
          ) : data ? (
            isMarkdown && viewMode === "rendered" ? (
              <div className="fp-md">
                <MessageResponse>{data.body}</MessageResponse>
              </div>
            ) : (
              <pre className="fp-code">
                <SyntaxHighlight body={data.body} lang={data.lang} />
              </pre>
            )
          ) : unsupportedReason ? (
            <div className="fp-empty">
              <div className="fp-empty-title">本文件不支持预览</div>
              <div className="fp-empty-hint">{reasonLabel(unsupportedReason)}</div>
            </div>
          ) : null}
        </div>
        <div className="fp-foot">
          <button className="fp-btn" disabled={!data} onClick={handleCopy}>
            <svg
              width="12"
              height="12"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <rect x="4" y="4" width="9" height="9" rx="1.5" />
              <path d="M3 11V3a1 1 0 0 1 1-1h7" />
            </svg>
            复制
          </button>
          <button className="fp-btn" disabled={!data} onClick={handleAttach}>
            <svg
              width="12"
              height="12"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <path d="M3 8h10M8 3v10" />
            </svg>
            添加到对话
          </button>
          <span className="fp-foot-spacer" />
          <button
            className="fp-btn fp-btn-ghost"
            onClick={() => {
              /* stub: 后续 milestone 接 system opener */
            }}
          >
            在编辑器中打开
            <svg
              width="11"
              height="11"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M9 3h4v4M14 3 7 10M11 8v5H3V5h5" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
