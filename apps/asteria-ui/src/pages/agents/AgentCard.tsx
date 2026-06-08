/**
 * AgentCard — agent list card (v2 style with pixel avatar).
 * Ported from .design-handoff/project/shared/pages-agents-editor.jsx
 */

import { useState } from "react";
import { PortalHost } from "../../shell/PortalHost";
import type { NavId } from "../../shell/Sidebar";
import { PixelAvatar } from "./PixelAvatar";

export interface AgentData {
  id: string;
  name: string;
  desc: string;
  avatar: string;
  model: string;
  tools: number;
  current?: boolean;
  /** Discovery source; "plugin" agents are read-only (no delete) — ADR-0015. */
  source?: "user" | "plugin";
  /**
   * ADR-0015 stage 3: a worker-only plugin agent (not standalone) shows the 下属
   * badge instead of 插件 — it is selectable only as another agent's worker.
   */
  workerOnly?: boolean;
}

interface AgentCardProps {
  agent: AgentData;
  onNav: (id: NavId | "settings") => void;
  onDelete: (agent: AgentData) => void;
  menuOpen: string | null;
  onMenuToggle: (id: string | null) => void;
}

export function AgentCard({ agent, onNav, onDelete, menuOpen, onMenuToggle }: AgentCardProps) {
  return (
    <a
      className={"acard acard-v2" + (agent.current ? " is-current" : "")}
      onClick={(e) => {
        e.preventDefault();
        window.location.hash = `editor?agent=${encodeURIComponent(agent.id)}`;
      }}
      href={`#editor?agent=${encodeURIComponent(agent.id)}`}
    >
      <div className="acard-top">
        <PixelAvatar id={agent.avatar} size={52} />
        {agent.current && <span className="tag-mono badge-current">当前</span>}
        {agent.workerOnly ? (
          <span className="tag-mono badge-worker">下属</span>
        ) : agent.source === "plugin" ? (
          <span className="tag-mono badge-plugin">插件</span>
        ) : null}
      </div>
      {agent.source !== "plugin" ? (
      <div className="acard-menu-wrap" onClick={(e) => e.stopPropagation()}>
        <button
          className="acard-menu-btn"
          aria-label="更多"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onMenuToggle(menuOpen === agent.id ? null : agent.id);
          }}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
            <circle cx="3" cy="8" r="1.4" />
            <circle cx="8" cy="8" r="1.4" />
            <circle cx="13" cy="8" r="1.4" />
          </svg>
        </button>
        {menuOpen === agent.id && (
          <div className="acard-menu" role="menu">
            <button
              className="acard-menu-item is-danger"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onMenuToggle(null);
                onDelete(agent);
              }}
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              >
                <path d="M3 4h10M6 4V2.5h4V4M5 4l.7 9.2a1 1 0 0 0 1 .8h2.6a1 1 0 0 0 1-.8L11 4" />
              </svg>
              删除
            </button>
          </div>
        )}
      </div>
      ) : null}
      <div className="acard-name">{agent.name}</div>
      <div className="acard-desc">{agent.desc}</div>
      <div className="acard-foot">
        <button
          className="acard-chat"
          onClick={(e) => {
            e.stopPropagation();
            window.location.hash = `conv?agent=${encodeURIComponent(agent.id)}`;
          }}
        >
          <svg
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
          >
            <path d="M14 8a5 5 0 0 1-5 5H6l-3 2v-7a5 5 0 0 1 5-5h1a5 5 0 0 1 5 5z" />
          </svg>
          开聊
        </button>
      </div>
    </a>
  );
}

interface DeleteConfirmProps {
  agent: AgentData;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteConfirmDialog({ agent, onCancel, onConfirm }: DeleteConfirmProps) {
  return (
    <PortalHost>
      <>
        <div className="agdel-scrim" onClick={onCancel} />
        <div className="agdel" role="dialog" aria-modal="true">
          <div className="agdel-head">
            <div className="agdel-icon">
              <svg
                width="20"
                height="20"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
              >
                <path d="M8 1.5l7 13H1z" />
                <path d="M8 6v4M8 12v.5" strokeLinecap="round" />
              </svg>
            </div>
            <div className="agdel-text">
              <h3 className="agdel-title">删除「{agent.name}」?</h3>
              <p className="agdel-sub">
                此操作不可恢复。该智能体的对话历史会保留，但无法再发起新对话。
              </p>
            </div>
          </div>
          <div className="agdel-foot">
            <button className="btn btn-sm" onClick={onCancel}>
              取消
            </button>
            <button className="btn btn-sm agdel-confirm" onClick={onConfirm}>
              删除
            </button>
          </div>
        </div>
      </>
    </PortalHost>
  );
}
