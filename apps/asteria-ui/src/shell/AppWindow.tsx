import { useCallback, type ReactNode } from "react";
import { useAppSettings } from "../stores/useAppSettings";
import { isNativeShell, TitlebarToolbarProvider } from "./TitlebarToolbar";

interface AppWindowProps {
  children: ReactNode;
}

/**
 * AppWindow — fluid full-window container (data-* host + shell body). Native OS
 * decorations provide window controls (Path B).
 *
 * data-* attributes driven by the useAppSettings zustand store; accent /
 * mono-tags / conv-rail / conv-state remain locked. `data-sidebar-glass` /
 * `data-chat-bg` / `data-composer-shrink` are also written by the inline
 * `<head>` script in `index.html` to prevent first-paint flash — AppWindow
 * writes `.app-window` while `applyAppSettingsToDom` writes `<html>` (dual
 * host).
 */
export function AppWindow({ children }: AppWindowProps) {
  const sidebarMode = useAppSettings((s) => s.sidebarMode);
  const sidebarGlass = useAppSettings((s) => s.sidebarGlass);
  const chatBg = useAppSettings((s) => s.chatBg);
  const composerShrink = useAppSettings((s) => s.composerShrink);
  const _density = useAppSettings((s) => s._density);
  const _card = useAppSettings((s) => s._card);
  const setSidebarMode = useAppSettings((s) => s.setSidebarMode);

  const handleToggleSidebar = useCallback(() => {
    const current = useAppSettings.getState().sidebarMode;
    setSidebarMode(current === "rail" ? "expanded" : "rail");
  }, [setSidebarMode]);

  return (
    <div className="page-wrap">
      <div
        className="app-window"
        data-testid="app-window"
        data-density={_density}
        data-accent="warm"
        data-sidebar={sidebarMode}
        data-sidebar-glass={sidebarGlass ? "on" : "off"}
        data-chat-bg={chatBg}
        data-composer-shrink={composerShrink ? "on" : "off"}
        data-card={_card}
        data-mono-tags="on"
        data-conv-rail="on"
        data-conv-state="normal"
      >
        <TitlebarToolbarProvider
          sidebarMode={sidebarMode}
          onToggleSidebar={handleToggleSidebar}
        >
          <div className="shell-body">
            {sidebarMode === "rail" && !isNativeShell() && (
              <button
                className="sb-expand"
                onClick={() => setSidebarMode("expanded")}
                title="展开侧边栏"
                aria-label="展开侧边栏"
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
                  <path d="M6 3v10" />
                </svg>
              </button>
            )}
            {children}
          </div>
        </TitlebarToolbarProvider>
      </div>
    </div>
  );
}
