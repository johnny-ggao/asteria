/**
 * AttachMenu — composer attachment popover (COMP-02).
 *
 * Five primary actions plus a recent-files fixture section.
 * Browse project wires to onBrowseProject; other actions stub via sonner toast (D-A1).
 */

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

export interface AttachMenuProps {
  onBrowseProject: () => void;
  /** Fidelity capture only — force popover open for screenshot. */
  fidelityDefaultOpen?: boolean;
}

const RECENT_FIXTURE = [
  { name: "tokens.css", ext: "css", extLabel: "CSS", meta: "shared/" },
  { name: "00-base.css", ext: "css", extLabel: "CSS", meta: "styles/" },
  { name: "hover-scrollbar.png", ext: "png", extLabel: "PNG", meta: "今天 14:08" },
  { name: "composer.tsx", ext: "tsx", extLabel: "TSX", meta: "src/ui/" },
] as const;

function PlusIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      <path d="M3 8h10M8 3v10" />
    </svg>
  );
}

function FileIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="M9 2H4v12h8V6z" />
      <path d="M9 2v4h4" />
    </svg>
  );
}

function ImageIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <rect x="2" y="3" width="12" height="10" rx="1.5" />
      <circle cx="6" cy="7" r="1.2" />
      <path d="M14 11l-3-3-5 5" />
    </svg>
  );
}

function ScreenshotIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <rect x="2" y="3" width="12" height="9" rx="1" />
      <path d="M5 14h6" />
    </svg>
  );
}

function ClipboardIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="10" height="11" rx="1" />
      <path d="M6 3V2h4v1" />
    </svg>
  );
}

function FolderIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="M2 4.5a1 1 0 0 1 1-1h3l1.5 1.5H13a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" />
    </svg>
  );
}

export function AttachMenu({ onBrowseProject, fidelityDefaultOpen = false }: AttachMenuProps) {
  const [open, setOpen] = useState(fidelityDefaultOpen);
  const menuRef = useRef<HTMLDivElement>(null);

  const stubAttach = () => {
    toast.info("功能即将支持");
    setOpen(false);
  };

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClick);
    }
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  return (
    <div style={{ position: "relative" }}>
      <button
        className="cbtn"
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <PlusIcon />
        <span>添加</span>
      </button>

      {open && (
        <div
          ref={menuRef}
          className="cbtn-add-menu"
          role="menu"
          aria-label="附加菜单"
        >
          <button className="cam-item" type="button" role="menuitem" onClick={stubAttach}>
            <FileIcon />
            <span className="cam-l">
              <span className="cam-name">上传文件…</span>
              <span className="cam-meta">从本机选择</span>
            </span>
            <span className="cam-kbd">⌘O</span>
          </button>

          <button className="cam-item" type="button" role="menuitem" onClick={stubAttach}>
            <ImageIcon />
            <span className="cam-l">
              <span className="cam-name">上传图片…</span>
              <span className="cam-meta">PNG / JPG / SVG</span>
            </span>
          </button>

          <button className="cam-item" type="button" role="menuitem" onClick={stubAttach}>
            <ScreenshotIcon />
            <span className="cam-l">
              <span className="cam-name">截屏并附加</span>
              <span className="cam-meta">框选区域</span>
            </span>
            <span className="cam-kbd">⇧⌘5</span>
          </button>

          <button className="cam-item" type="button" role="menuitem" onClick={stubAttach}>
            <ClipboardIcon />
            <span className="cam-l">
              <span className="cam-name">从剪贴板粘贴</span>
              <span className="cam-meta">文本 / 图片 / 文件</span>
            </span>
            <span className="cam-kbd">⌘V</span>
          </button>

          <div className="cam-sep" />

          <div className="cam-section">最近文件</div>

          {RECENT_FIXTURE.map((file) => (
            <button
              key={file.name}
              className="cam-item cam-item-recent"
              type="button"
              role="menuitem"
              onClick={stubAttach}
            >
              <span className={`cam-ext ${file.ext}`}>{file.extLabel}</span>
              <span className="cam-l">
                <span className="cam-name">{file.name}</span>
                <span className="cam-meta">{file.meta}</span>
              </span>
            </button>
          ))}

          <div className="cam-sep" />

          <button
            className="cam-item"
            type="button"
            role="menuitem"
            onClick={() => {
              onBrowseProject();
              setOpen(false);
            }}
          >
            <FolderIcon />
            <span className="cam-l">
              <span className="cam-name">从项目文件…</span>
              <span className="cam-meta">浏览已关联的项目</span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
