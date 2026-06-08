import { type ReactNode } from "react";
import { useAppSettings } from "../stores/useAppSettings";
import { isNativeShell } from "./TitlebarToolbar";

export type NavId =
  | "conv"
  | "agents"
  | "editor"
  | "plugins"
  | "schedules"
  | "connections"
  | "channels"
  | "history"
  | "settings";

export const NAV_ITEMS: Array<{ id: NavId; label: string; hidden?: boolean }> = [
  { id: "conv",        label: "新消息" },
  { id: "agents",      label: "智能体" },
  { id: "editor",      label: "编辑器", hidden: true },
  { id: "plugins",     label: "插件" },
  { id: "schedules",   label: "定时任务" },
  { id: "connections", label: "连接" },
  { id: "channels",    label: "消息渠道" },
  { id: "history",     label: "历史" },
];

const SIDEBAR_PANEL_ICON = (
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
    <path d="M6 3v10" />
  </svg>
);

function NavIcon({ id }: { id: NavId | "settings" }): ReactNode {
  const c = {
    width: 16,
    height: 16,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  switch (id) {
    case "conv":
      return (
        <svg {...c} viewBox="0 0 24 24">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      );
    case "agents":
      return (
        <svg {...c} viewBox="0 0 24 24">
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 21v-1a7 7 0 0 1 14 0v1" />
        </svg>
      );
    case "editor":
      return (
        <svg {...c} viewBox="0 0 24 24">
          <path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" />
        </svg>
      );
    case "plugins":
      return (
        <svg {...c} viewBox="0 0 24 24">
          <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4M7 7h10v10H7z" />
        </svg>
      );
    case "schedules":
      return (
        <svg {...c} viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case "history":
      return (
        <svg {...c} viewBox="0 0 24 24">
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5M12 7v5l3 2" />
        </svg>
      );
    case "connections":
      return (
        <svg {...c} viewBox="0 0 24 24">
          <path d="M9 12h6M7 8a4 4 0 0 0 0 8h2M17 16a4 4 0 0 0 0-8h-2" />
        </svg>
      );
    case "channels":
      return (
        <svg {...c} viewBox="0 0 24 24">
          <path d="M3 5h18v11H7l-4 4z" />
          <path d="M8 10h8M8 13h5" />
        </svg>
      );
    case "settings":
      return (
        <svg {...c} viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      );
    default:
      return null;
  }
}

export interface SidebarProps {
  active: NavId | "settings";
  onNav: (id: NavId | "settings") => void;
  onCollapse: () => void;
}

// `onCollapse` retained for back-compat; will be dropped when App.tsx 桥 is removed in plan 02-04
export function Sidebar({ active, onNav, onCollapse: _onCollapse }: SidebarProps) {
  const sidebarMode = useAppSettings((s) => s.sidebarMode);
  const setSidebarMode = useAppSettings((s) => s.setSidebarMode);

  return (
    <aside className="sidebar">
      {sidebarMode === "expanded" && !isNativeShell() && (
        <button
          className="sb-collapse"
          onClick={() => setSidebarMode("rail")}
          title="收起侧边栏"
          aria-label="收起侧边栏"
        >
          {SIDEBAR_PANEL_ICON}
        </button>
      )}

      <nav className="sb-nav">
        {NAV_ITEMS.filter((i) => !i.hidden).map((item) => (
          <a
            key={item.id}
            className={"sb-item" + (active === item.id ? " sb-item-active" : "")}
            onClick={(e) => {
              e.preventDefault();
              onNav(item.id);
            }}
            href={"#" + item.id}
          >
            <NavIcon id={item.id} />
            <span>{item.label}</span>
          </a>
        ))}
      </nav>

      <div className="sb-bottom">
        <a
          className={"sb-item" + (active === "settings" ? " sb-item-active" : "")}
          onClick={(e) => {
            e.preventDefault();
            onNav("settings");
          }}
          href="#settings"
        >
          <NavIcon id="settings" />
          <span>设置</span>
        </a>
      </div>
    </aside>
  );
}
