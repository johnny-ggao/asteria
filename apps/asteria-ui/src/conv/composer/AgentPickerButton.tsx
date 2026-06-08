/**
 * AgentPickerButton — compact agent selector used in the conv topbar and composer bar.
 *
 * Design source: conv-extra.css .conv-agent-picker / .conv-agent-avatar;
 *                conv-extra-4.css .cbtn-project-menu / .cppm-* (reused for drop-down).
 *
 * OQ-A=A1: selecting a different agent calls onSelectAgent(id), which causes
 * PageConv to clear conversationId and re-create a new conversation via
 * conversationsApi.create(). "Switch agent = new conversation" semantics.
 *
 * No avatar asset loading in this slice — uses name initials as fallback.
 * Real avatar rendering is a follow-up (when avatar preset system is wired).
 */

import { useState } from "react";
import { PixelAvatar } from "../../pages/agents/PixelAvatar";

export interface AgentPickerAgent {
  id: string;
  name: string;
  model?: string;
  avatar?: string;
}

interface AgentPickerButtonProps {
  agents: AgentPickerAgent[];
  selectedAgentId: string | null;
  onSelectAgent: (id: string) => void;
  /** Visual variant: topbar/composer legacy dropdowns, or centered hero dialog. */
  variant?: "topbar" | "composer" | "hero";
  /** Gateway bootstrap still loading /v1/agents. */
  agentsLoading?: boolean;
  /** Bootstrap or runtime error message. */
  agentsError?: string | null;
  /** Called when the user opens the picker (retry bootstrap / refresh). */
  onOpen?: () => void;
}

function AgentAvatar({ agent }: { agent: AgentPickerAgent }) {
  if (agent.avatar) {
    return <PixelAvatar id={agent.avatar} size={24} />;
  }
  const initials = agent.name.slice(0, 2).toUpperCase();
  return (
    <span
      className="conv-agent-avatar"
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

function ChevronIcon() {
  return (
    <svg
      width="8"
      height="8"
      viewBox="0 0 10 10"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      <path d="M2 4l3 3 3-3" />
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

function CloseIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M4 4l8 8M12 4L4 12" />
    </svg>
  );
}

export function AgentPickerButton({
  agents,
  selectedAgentId,
  onSelectAgent,
  variant = "topbar",
  agentsLoading = false,
  agentsError = null,
  onOpen,
}: AgentPickerButtonProps) {
  const [open, setOpen] = useState(false);

  const selected = agents.find((a) => a.id === selectedAgentId) ?? agents[0] ?? null;

  function handleSelect(id: string) {
    onSelectAgent(id);
    setOpen(false);
  }

  function toggleOpen() {
    setOpen((wasOpen) => {
      const next = !wasOpen;
      if (next) {
        onOpen?.();
      }
      return next;
    });
  }

  function emptyMessage(): string {
    if (agentsLoading) {return "正在加载智能体…";}
    if (agentsError) {return agentsError;}
    return "暂无可用智能体，请先在「智能体」页创建";
  }

  function renderEmptyMenu(className: string) {
    return (
      <div className={className} role="status" aria-live="polite">
        <div className="cppm-section">切换智能体</div>
        <div className="cppm-item" style={{ cursor: "default", color: "var(--text-2)" }}>
          {emptyMessage()}
        </div>
      </div>
    );
  }

  function renderAgentList() {
    if (agents.length === 0) {
      return (
        <div className="conv-agent-dialog-empty" role="status" aria-live="polite">
          {emptyMessage()}
        </div>
      );
    }
    return agents.map((agent) => (
      <button
        key={agent.id}
        className={"conv-agent-dialog-item" + (agent.id === selected?.id ? " is-on" : "")}
        role="option"
        aria-selected={agent.id === selected?.id}
        type="button"
        onClick={() => handleSelect(agent.id)}
      >
        <span className="conv-agent-dialog-avatar">
          {agent.avatar ? (
            <PixelAvatar id={agent.avatar} size={36} />
          ) : (
            <AgentAvatar agent={agent} />
          )}
        </span>
        <span className="conv-agent-dialog-main">
          <span className="conv-agent-dialog-name">{agent.name}</span>
          {agent.model && <span className="conv-agent-dialog-meta">{agent.model}</span>}
        </span>
        {agent.id === selected?.id && <CheckIcon />}
      </button>
    ));
  }

  if (variant === "hero") {
    return (
      <div className="conv-agent-picker-wrap conv-agent-picker-wrap-hero">
        <button
          className="conv-agent-picker-hero"
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`切换智能体，当前为${selected?.name ?? "未选择智能体"}`}
          onClick={toggleOpen}
        >
          {selected?.avatar ? (
            <PixelAvatar id={selected.avatar} size={52} ring />
          ) : selected ? (
            <AgentAvatar agent={selected} />
          ) : (
            <span className="conv-agent-avatar" aria-hidden="true">?</span>
          )}
          <span className="conv-agent-hero-chevron" aria-hidden="true">
            <ChevronIcon />
          </span>
        </button>

        {open && (
          <div
            className="conv-agent-dialog-backdrop"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {setOpen(false);}
            }}
          >
            <div
              className="conv-agent-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="conv-agent-dialog-title"
            >
              <div className="conv-agent-dialog-head">
                <div className="conv-agent-dialog-head-text">
                  <h2 className="conv-agent-dialog-title" id="conv-agent-dialog-title">
                    选择智能体
                  </h2>
                  <p className="conv-agent-dialog-sub">切换后会开启一段新的对话</p>
                </div>
                <button
                  className="conv-agent-dialog-close"
                  type="button"
                  aria-label="关闭智能体选择"
                  onClick={() => setOpen(false)}
                >
                  <CloseIcon />
                </button>
              </div>
              <div className="conv-agent-dialog-list" role="listbox" aria-label="智能体列表">
                {renderAgentList()}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (variant === "topbar") {
    return (
      <div className="conv-agent-picker-wrap" style={{ position: "relative" }}>
        <button
          className="conv-agent-picker"
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={toggleOpen}
        >
          {selected && <AgentAvatar agent={selected} />}
          <span>{selected?.name ?? "选择智能体"}</span>
          <ChevronIcon />
        </button>

        {open && agents.length > 0 && (
          <div className="cbtn-project-menu conv-agent-menu" role="listbox" aria-label="智能体列表">
            <div className="cppm-section">切换智能体</div>
            {agents.map((agent) => (
              <button
                key={agent.id}
                className={"cppm-item conv-agent-menu-item" + (agent.id === selected?.id ? " is-on" : "")}
                role="option"
                aria-selected={agent.id === selected?.id}
                type="button"
                onClick={() => handleSelect(agent.id)}
              >
                <AgentAvatar agent={agent} />
                <span className="cppm-item-l">
                  <span className="cppm-item-name">{agent.name}</span>
                  {agent.model && <span className="cppm-item-meta">{agent.model}</span>}
                </span>
                {agent.id === selected?.id && <CheckIcon />}
              </button>
            ))}
          </div>
        )}
        {open && agents.length === 0 && renderEmptyMenu("cbtn-project-menu conv-agent-menu")}
      </div>
    );
  }

  // composer variant — uses @智能体 cbtn style
  return (
    <div className="cbtn-agent-wrap" style={{ position: "relative" }}>
      <button
        className="cbtn"
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggleOpen}
      >
        @智能体
      </button>

      {open && agents.length > 0 && (
        <div className="cbtn-project-menu conv-agent-menu" role="listbox" aria-label="智能体列表">
          <div className="cppm-section">切换智能体</div>
          {agents.map((agent) => (
            <button
              key={agent.id}
              className={"cppm-item conv-agent-menu-item" + (agent.id === selected?.id ? " is-on" : "")}
              role="option"
              aria-selected={agent.id === selected?.id}
              type="button"
              onClick={() => handleSelect(agent.id)}
            >
              <AgentAvatar agent={agent} />
              <span className="cppm-item-l">
                <span className="cppm-item-name">{agent.name}</span>
                {agent.model && <span className="cppm-item-meta">{agent.model}</span>}
              </span>
              {agent.id === selected?.id && <CheckIcon />}
            </button>
          ))}
        </div>
      )}
      {open && agents.length === 0 && renderEmptyMenu("cbtn-project-menu conv-agent-menu")}
    </div>
  );
}
