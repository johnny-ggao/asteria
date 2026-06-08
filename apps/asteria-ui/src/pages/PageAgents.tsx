/**
 * PageAgents — agent list page with card grid.
 * Ported from .design-handoff/project/shared/pages-agents-editor.jsx
 * S11b: wired to real /v1/agents via RuntimeProvider context (liveData fallback DEMO pattern).
 * View/CSS frozen.
 */

import { useEffect, useState } from "react";
import type { NavId } from "../shell/Sidebar";
import { AgentCard, DeleteConfirmDialog, type AgentData } from "./agents/AgentCard";
import { PixelAvatar } from "./agents/PixelAvatar";
import { agentsApi, type AgentDto } from "../api/agents";
import { useApiClient, useBootstrap } from "../runtime/RuntimeProvider";

/** Map AgentDto from /v1/agents to the frozen AgentData view-prop shape. */
function dtoToAgentData(dto: AgentDto): AgentData {
  return {
    id: dto.id,
    name: dto.name,
    desc: dto.description,
    avatar: dto.avatar ?? "teal",
    model: dto.model,
    tools: dto.tools.length,
    source: dto.source,
    workerOnly: dto.workerOnly,
  };
}

const DEMO_AGENTS: AgentData[] = [
  {
    id: "rc",
    name: "研发协作员",
    desc: "帮你阅读代码库、写补丁、跑回归测试。",
    avatar: "glasses",
    model: "sonnet-4.5",
    tools: 8,
    current: true,
  },
  {
    id: "rs",
    name: "研究员",
    desc: "联网搜索 + 文献查找，会标注信息来源。",
    avatar: "teal",
    model: "sonnet-4.5",
    tools: 12,
  },
  {
    id: "ds",
    name: "设计批评家",
    desc: "看截图给 UI 反馈，口气直接，会给重写建议。",
    avatar: "purple",
    model: "opus-4",
    tools: 5,
  },
];

interface PageAgentsProps {
  onNav: (id: NavId | "settings") => void;
}

export function PageAgents({ onNav }: PageAgentsProps) {
  const apiClient = useApiClient();
  const { bootstrapped } = useBootstrap();
  const [liveData, setLiveData] = useState<AgentData[] | null>(null);
  const [agents, setAgents] = useState<AgentData[]>(DEMO_AGENTS);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<AgentData | null>(null);

  // Fetch real agents from /v1/agents when apiClient is available
  useEffect(() => {
    if (!apiClient || !bootstrapped) {return;}
    let cancelled = false;
    agentsApi.list(apiClient).then((dtos) => {
      if (cancelled) {return;}
      setLiveData(dtos.map(dtoToAgentData));
    }).catch((err) => {
      if (!cancelled) {
        console.error("[PageAgents] failed to load agents:", err);
      }
    });
    return () => { cancelled = true; };
  }, [apiClient, bootstrapped]);

  // Use live data if available; otherwise fall back to DEMO
  const displayAgents = liveData ?? DEMO_AGENTS;

  // Sync display agents into local state for delete operations
  useEffect(() => {
    setAgents(displayAgents);
  }, [liveData]);

  // close menu on doc click
  useEffect(() => {
    if (!menuOpen) {return;}
    const onDoc = () => setMenuOpen(null);
    document.addEventListener("click", onDoc);
    return () => document.removeEventListener("click", onDoc);
  }, [menuOpen]);

  // close delete confirm on Escape
  useEffect(() => {
    if (!confirmDel) {return;}
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {setConfirmDel(null);}
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmDel]);

  const doDelete = () => {
    if (!confirmDel) {return;}
    setAgents((list) => list.filter((x) => x.id !== confirmDel.id));
    setConfirmDel(null);
  };

  return (
    <>
      <div className="agents-header">
        <div className="agents-header-row">
          <div className="agents-title-block">
            <h1 className="page-title">智能体</h1>
            <p className="page-sub">
              每个智能体绑定模型、工具权限与人格设定。点击卡片进入编辑，点对话图标直接开聊。
            </p>
          </div>
          <div style={{ display: "inline-flex", gap: 10, alignItems: "center" }}>
            <div className="search-pill">
              <svg
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              >
                <circle cx="7" cy="7" r="5" />
                <path d="M14 14l-3.5-3.5" />
              </svg>
              搜索智能体…
              <kbd className="meta-mono">⌘K</kbd>
            </div>
            <button className="btn btn-primary" onClick={() => onNav("editor")}>
              <svg
                className="icon icon-sm"
                viewBox="0 0 24 24"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
              新建
            </button>
          </div>
        </div>
      </div>

      <div className="agents-grid">
        {/* new agent card */}
        <button className="acard acard-new" onClick={() => onNav("editor")}>
          <div className="acard-newmark">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
          </div>
          <div className="acard-name">新建智能体</div>
          <div className="acard-desc">从空白开始，或者复制一个现有的来改。</div>
        </button>

        {agents.map((a) => (
          <AgentCard
            key={a.id}
            agent={a}
            onNav={onNav}
            onDelete={(agent) => setConfirmDel(agent)}
            menuOpen={menuOpen}
            onMenuToggle={setMenuOpen}
          />
        ))}
      </div>

      {confirmDel && (
        <DeleteConfirmDialog
          agent={confirmDel}
          onCancel={() => setConfirmDel(null)}
          onConfirm={doDelete}
        />
      )}
    </>
  );
}
