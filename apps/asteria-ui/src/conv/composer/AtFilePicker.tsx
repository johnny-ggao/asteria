/**
 * AtFilePicker — @-triggered working-directory file picker (COMP-07).
 *
 * Stateless popover: Composer (Plan 07) injects query/anchor/open state.
 * Window keydown listener handles Escape / Arrow / Enter / Tab when open;
 * Composer textarea must early-return those keys when atOpen=true.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, RefObject } from "react";
import { useFileTree } from "../files/FileExplorer";
import type { FileNodeData } from "../files/types";

export interface AtFilePickerProps {
  open: boolean;
  workingDirectory: string | null;
  /** Substring from `@` to caret in the composer textarea. */
  query: string;
  /** Viewport-relative caret coordinates. */
  anchor: { x: number; y: number } | null;
  onAttachFile: (node: FileNodeData) => void;
  onClose: () => void;
  /**
   * Textarea ref from the Composer parent — outside-click handler treats
   * mousedown inside textarea as in-bounds and does NOT close popover.
   * Without this, clicking back into the textarea (or its mousedown event
   * fired by character input on some browsers) would immediately close.
   */
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
  /** Fidelity capture only — bypass useFileTree with deterministic rows. */
  fixtureNodes?: FileNodeData[];
}

const MAX_ROWS = 8;

function flattenFiles(nodes: FileNodeData[]): FileNodeData[] {
  const files: FileNodeData[] = [];
  for (const node of nodes) {
    if (node.type === "file") {
      files.push(node);
    }
    if (node.children != null && node.children.length > 0) {
      files.push(...flattenFiles(node.children));
    }
  }
  return files;
}

function filePath(node: FileNodeData): string {
  return node.absPath ?? node.meta ?? "";
}

function extLabel(node: FileNodeData): string {
  if (node.ext == null || node.ext === "") {
    return "";
  }
  return `.${node.ext}`;
}

export function AtFilePicker({
  open,
  workingDirectory,
  query,
  anchor,
  onAttachFile,
  onClose,
  textareaRef,
  fixtureNodes,
}: AtFilePickerProps) {
  const tree = useFileTree(workingDirectory, false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const files = fixtureNodes ?? flattenFiles(tree.nodes);
    const needle = query.trim().toLowerCase();
    const matched =
      needle === ""
        ? files
        : files.filter((node) => {
            const path = filePath(node);
            return (
              node.name.toLowerCase().includes(needle) ||
              path.toLowerCase().includes(needle)
            );
          });
    return matched.slice(0, MAX_ROWS);
  }, [tree.nodes, query, fixtureNodes]);

  useEffect(() => {
    setHighlightIdx(0);
  }, [query, filtered.length]);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightIdx((i) => Math.min(i + 1, Math.max(filtered.length - 1, 0)));
        return;
      }

      if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightIdx((i) => Math.max(i - 1, 0));
        return;
      }

      if (e.key === "Enter" || e.key === "Tab") {
        const selected = filtered[highlightIdx];
        if (selected == null) {
          return;
        }
        e.preventDefault();
        onAttachFile(selected);
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, filtered, highlightIdx, onAttachFile, onClose]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const target = e.target as Node | null;
      if (target == null) {return;}
      if (menuRef.current && menuRef.current.contains(target)) {return;}
      // Grace zone: mousedown inside textarea must not close popover —
      // user is still typing the `@…` query (Plan 05-11 Gap 2).
      if (textareaRef?.current && textareaRef.current.contains(target)) {return;}
      onClose();
    }
    if (open) {
      document.addEventListener("mousedown", handleClick);
    }
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open, onClose, textareaRef]);

  if (!open) {
    return null;
  }

  // Fixed positioning + bottom-anchored: popover floats above the textarea's
  // caret (anchor.y === rect.top of textarea). bottom = innerHeight - y + 4
  // pins the popover's bottom edge to 4px above the caret, never below where
  // composer-bar can clip it (Plan 05-11 Gap 2).
  const positionStyle: CSSProperties =
    anchor != null
      ? {
          position: "fixed",
          left: anchor.x,
          bottom: window.innerHeight - anchor.y + 4,
        }
      : {
          position: "fixed",
          left: 0,
          top: 0,
        };

  return (
    <div
      ref={menuRef}
      className="at-file-picker-menu"
      role="listbox"
      aria-label="工作目录文件"
      style={positionStyle}
    >
      {workingDirectory == null ? (
        <div className="cam-item" aria-disabled="true">
          <span className="cam-name">需先选择项目</span>
          <span className="cam-meta">通过左下角&quot;工作目录&quot;按钮选择</span>
        </div>
      ) : tree.loadState === "loading" ? (
        <div className="cam-item" aria-busy="true">
          读取中…
        </div>
      ) : filtered.length === 0 ? (
        <div className="cam-item" aria-disabled="true">
          <span className="cam-name">无匹配文件</span>
          <span className="cam-meta">筛选词:&quot;{query}&quot;</span>
        </div>
      ) : (
        <>
          <div className="cam-section">工作目录文件</div>
          {filtered.map((node, i) => (
            <button
              key={`${node.name}-${filePath(node)}-${i}`}
              type="button"
              className={"cam-item" + (i === highlightIdx ? " is-highlighted" : "")}
              role="option"
              aria-selected={i === highlightIdx}
              onClick={() => {
                onAttachFile(node);
                onClose();
              }}
            >
              <span className="cam-ext">{extLabel(node)}</span>
              <span className="cam-l">
                <span className="cam-name">{node.name}</span>
                <span className="cam-meta">{filePath(node)}</span>
              </span>
            </button>
          ))}
        </>
      )}
    </div>
  );
}
