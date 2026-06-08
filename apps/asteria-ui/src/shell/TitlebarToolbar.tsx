import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { SidebarMode } from "../stores/useAppSettings";

interface TitlebarToolbarContextValue {
  setTrailingActions: (node: ReactNode | null) => void;
}

const TitlebarToolbarContext = createContext<TitlebarToolbarContextValue | null>(
  null,
);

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

function isNativeShell(): boolean {
  if (typeof document === "undefined") {return false;}
  return document.documentElement.getAttribute("data-native-shell") === "true";
}

export { isNativeShell };

interface TitlebarToolbarProviderProps {
  children: ReactNode;
  sidebarMode: SidebarMode;
  onToggleSidebar: () => void;
}

/**
 * TitlebarToolbarProvider — macOS overlay titlebar band for native shell.
 * Sidebar toggle is rendered inline (not portaled) so Tauri drag regions do
 * not swallow its click handler; pages register trailing actions via hook.
 */
export function TitlebarToolbarProvider({
  children,
  sidebarMode,
  onToggleSidebar,
}: TitlebarToolbarProviderProps) {
  const [trailingActions, setTrailingActionsState] = useState<ReactNode | null>(null);

  const setTrailingActions = useCallback((node: ReactNode | null) => {
    setTrailingActionsState(node);
  }, []);

  const value = useMemo(
    () => ({ setTrailingActions }),
    [setTrailingActions],
  );

  const native = isNativeShell();
  const showToolbar = native || trailingActions !== null;
  const sidebarExpanded = sidebarMode === "expanded";

  return (
    <TitlebarToolbarContext.Provider value={value}>
      {children}
      {showToolbar && (
        <div className="shell-titlebar-toolbar" data-testid="shell-titlebar-toolbar">
          {native && (
            <div
              className="shell-titlebar-toolbar-leading"
              data-testid="shell-titlebar-toolbar-leading"
            >
              <button
                className="btn-icon sb-titlebar-sidebar"
                type="button"
                onPointerDown={(event) => {
                  event.stopPropagation();
                }}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onToggleSidebar();
                }}
                title={sidebarExpanded ? "收起侧边栏" : "展开侧边栏"}
                aria-label={sidebarExpanded ? "收起侧边栏" : "展开侧边栏"}
              >
                {SIDEBAR_PANEL_ICON}
              </button>
            </div>
          )}
          <div className="shell-titlebar-toolbar-spacer" data-tauri-drag-region="" />
          <div className="shell-titlebar-toolbar-trailing">{trailingActions}</div>
        </div>
      )}
    </TitlebarToolbarContext.Provider>
  );
}

function useTitlebarSlot(actions: ReactNode | null): void {
  const ctx = useContext(TitlebarToolbarContext);
  const setter = ctx?.setTrailingActions;

  useEffect(() => {
    if (!setter || !isNativeShell()) {return;}
    setter(actions);
    return () => {
      setter(null);
    };
  }, [setter, actions]);
}

/** Register right-side titlebar actions (e.g. conv page toolbar). */
export function useTitlebarToolbarActions(actions: ReactNode | null): void {
  useTitlebarSlot(actions);
}
