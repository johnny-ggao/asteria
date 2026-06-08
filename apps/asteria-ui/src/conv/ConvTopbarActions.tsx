import type { NavId } from "../shell/Sidebar";

export interface ConvTopbarActionsProps {
  onNav: (id: NavId | "settings") => void;
  railOpen: boolean;
  onToggleRail: () => void;
  contextPanelOpen: boolean;
  onToggleContext: () => void;
}

/**
 * ConvTopbarActions — conversation page toolbar buttons (search, history, new,
 * more, context inspector, rail). Rendered in-page on browser dev; in Tauri
 * native shell they mount into `shell-titlebar-toolbar` via TitlebarToolbar.
 */
export function ConvTopbarActions({
  onNav,
  railOpen,
  onToggleRail,
  contextPanelOpen,
  onToggleContext,
}: ConvTopbarActionsProps) {
  return (
    <>
      <button className="btn-icon" type="button" title="搜索" aria-label="搜索">
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <circle cx="7" cy="7" r="5" />
          <path d="M14 14l-3.5-3.5" />
        </svg>
      </button>
      <button
        className="btn-icon"
        type="button"
        title="历史"
        aria-label="历史"
        onClick={() => onNav("history")}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <path d="M2 8a6 6 0 1 0 2-4.5L2 5" />
          <path d="M2 2v3h3M8 4v4l2 1.5" />
        </svg>
      </button>
      <button className="btn-icon" type="button" title="新建" aria-label="新建">
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <path d="M3 8h10M8 3v10" />
        </svg>
      </button>
      <button className="btn-icon" type="button" title="更多" aria-label="更多">
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <circle cx="3" cy="8" r="1" />
          <circle cx="8" cy="8" r="1" />
          <circle cx="13" cy="8" r="1" />
        </svg>
      </button>
      <button
        className={`btn-icon conv-context-toggle${contextPanelOpen ? " is-on" : ""}`}
        type="button"
        title={contextPanelOpen ? "关闭上下文诊断" : "上下文诊断"}
        aria-label="上下文诊断"
        aria-pressed={contextPanelOpen}
        onClick={onToggleContext}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="8" cy="8" r="6" />
          <path d="M8 7.5v3" />
          <path d="M8 5.2h.01" />
        </svg>
      </button>
      <button
        className={`btn-icon conv-rail-toggle${railOpen ? " is-on" : ""}`}
        type="button"
        title={railOpen ? "关闭右侧面板" : "打开右侧面板"}
        aria-label={railOpen ? "关闭右侧面板" : "打开右侧面板"}
        aria-pressed={railOpen}
        onClick={onToggleRail}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="2" y="3" width="12" height="10" rx="1.5" />
          <path d="M11 3v10" />
        </svg>
      </button>
    </>
  );
}
