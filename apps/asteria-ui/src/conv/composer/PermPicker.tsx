/**
 * PermPicker — conversation permission mode toggle (COMP-03).
 *
 * Exposes default ↔ full_access in composer bar; optimistic update via
 * conversationsApi.update with rollback + inline error chip on failure.
 */

import { useEffect, useRef, useState } from "react";
import { useApiClient } from "../../runtime/RuntimeProvider";
import { conversationsApi } from "../../api/conversations";
import type { ConversationPermissionMode } from "@vulture/protocol/src/v1/conversation";

export interface PermPickerProps {
  conversationId: string | null;
  currentMode: ConversationPermissionMode;
  onChange: (next: ConversationPermissionMode) => void;
}

function ShieldIcon() {
  return (
    <svg
      data-testid="shield-icon"
      width="12"
      height="12"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      <path d="M8 2l5 2v4c0 3-2.2 5.4-5 6-2.8-.6-5-3-5-6V4z" />
    </svg>
  );
}

function ShieldCheckIcon() {
  return (
    <svg
      data-testid="shield-check-icon"
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      <path d="M8 2l5 2v4c0 3-2.2 5.4-5 6-2.8-.6-5-3-5-6V4z M5.5 8.2l1.8 1.8L11 6.5" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M3 8l4 4 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function triggerLabel(mode: ConversationPermissionMode): string {
  if (mode === "full_access") {return "完全访问权限";}
  if (mode === "default") {return "默认";}
  return mode;
}

function modeLabel(mode: ConversationPermissionMode): string {
  if (mode === "full_access") {return "完全访问权限";}
  return "默认";
}

export function PermPicker({ conversationId, currentMode, onChange }: PermPickerProps) {
  const apiClient = useApiClient();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const errorTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function select(next: ConversationPermissionMode) {
    setOpen(false);
    if (!apiClient || !conversationId || next === currentMode) {return;}
    const prev = currentMode;
    onChange(next);
    try {
      await conversationsApi.update(apiClient, conversationId, { permissionMode: next });
    } catch (e) {
      onChange(prev);
      const msg = e instanceof Error ? e.message : "切换失败";
      setError(
        "权限切换失败:" +
          msg +
          "。已恢复为「" +
          modeLabel(prev) +
          "」。",
      );
      if (errorTimer.current) {clearTimeout(errorTimer.current);}
      errorTimer.current = setTimeout(() => setError(null), 5000);
    }
  }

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

  useEffect(() => {
    return () => {
      if (errorTimer.current) {clearTimeout(errorTimer.current);}
    };
  }, []);

  return (
    <div style={{ position: "relative" }} ref={menuRef}>
      <button
        className={"cbtn" + (currentMode === "full_access" ? " is-on" : "")}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {currentMode === "full_access" ? <ShieldCheckIcon /> : <ShieldIcon />}
        <span>{triggerLabel(currentMode)}</span>
      </button>

      {open && (
        <div className="cbtn-add-menu" role="menu" aria-label="工具调用权限">
          <div className="cam-section">工具调用权限</div>

          <button
            role="menuitemradio"
            type="button"
            aria-checked={currentMode === "default"}
            className={"cam-item" + (currentMode === "default" ? " is-on" : "")}
            onClick={() => void select("default")}
          >
            <ShieldIcon />
            <span className="cam-l">
              <span className="cam-name">默认</span>
              <span className="cam-meta">敏感操作需要确认</span>
            </span>
            <span className="cam-kbd">⇧⌘P</span>
            {currentMode === "default" && <CheckIcon />}
          </button>

          <button
            role="menuitemradio"
            type="button"
            aria-checked={currentMode === "full_access"}
            className={"cam-item" + (currentMode === "full_access" ? " is-on" : "")}
            onClick={() => void select("full_access")}
          >
            <ShieldCheckIcon />
            <span className="cam-l">
              <span className="cam-name">完全访问权限</span>
              <span className="cam-meta">自动批准所有工具调用</span>
            </span>
            <span className="cam-kbd">⇧⌘F</span>
            {currentMode === "full_access" && <CheckIcon />}
          </button>
        </div>
      )}

      {error !== null && (
        <div className="perm-picker-error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
