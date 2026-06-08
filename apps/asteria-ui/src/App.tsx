import { useEffect, useState } from "react";
import { AppWindow } from "./shell/AppWindow";
import type { NavId } from "./shell/Sidebar";
import { Sidebar } from "./shell/Sidebar";
import { PageConv } from "./pages/PageConv";
import { PageAgents } from "./pages/PageAgents";
import { PageEditor } from "./pages/PageEditor";
import { PageHistory } from "./pages/PageHistory";
import { PagePlugins, type PluginsPageTab } from "./pages/PagePlugins";
import { PageSchedules } from "./pages/PageSchedules";
import { PageSettings } from "./pages/PageSettings";
import { PageConnections } from "./pages/PageConnections";
import { PageChannels } from "./pages/PageChannels";
import { RuntimeProvider } from "./runtime/RuntimeProvider";
import { SetupGate } from "./shell/SetupGate";
import { Toaster } from "sonner";
import { FidelityHarness } from "./fidelity/FidelityHarness";
import {
  isPhase4AtomFidelityState,
  isPhase4ConvSceneFidelityState,
} from "./fidelity/phase4-fidelity-states";
import {
  isPhase5AtomFidelityState,
  isPhase5ConvSceneFidelityState,
} from "./fidelity/phase5-fidelity-states";
import { isPhase6FidelityState } from "./fidelity/phase6-fidelity-states";
import { FidelityComposerHarness } from "./fidelity/FidelityComposerHarness";
import {
  isAtomFidelityState,
  isSceneFidelityState,
} from "./conv/runtime/__tests__/__fixtures__/fidelity-turns";

/**
 * App — hash router with all 10 routes pre-stubbed to PagePlaceholder.
 * Each page slice replaces its own placeholder with the real component.
 * App.tsx pre-stubs ALL routes so parallel slices only need a one-line swap.
 *
 * Route → activeNav mapping:
 *   editor → agents (editor is a modal overlay on agents page)
 *   all others → self
 *
 * OQ-A = A1: hash query #editor?agent=<id> carries agentId through the route.
 * getRouteFromHash returns {route, agentId} — query suffix does not break routing.
 */

// `pairings` is a legacy hash route (#pairings) embedded in the channels page:
// getRouteFromHash / routeToActiveNav fold it onto the channels page with the
// pairings tab. It is a RouteId but intentionally NOT a sidebar NavId.
// `skills` is a legacy hash route (#skills) embedded in the plugins page skills tab.
type RouteId = NavId | "settings" | "pairings" | "skills";

interface ParsedRoute {
  route: RouteId;
  agentId: string | null;
  conversationId: string | null;
  channelsTab: "channels" | "pairings";
  pluginsTab: PluginsPageTab;
}

function getRouteFromHash(): ParsedRoute {
  const raw = window.location.hash.slice(1); // e.g. "editor?agent=coder" or "conv?c=<id>"
  const qIdx = raw.indexOf("?");
  const path = (qIdx === -1 ? raw : raw.slice(0, qIdx)) as RouteId;
  const query = qIdx === -1 ? "" : raw.slice(qIdx + 1);
  const valid: RouteId[] = [
    "conv", "agents", "editor", "skills", "plugins",
    "schedules", "connections", "channels", "pairings",
    "history", "settings",
  ];
  let route: RouteId = valid.includes(path) ? path : "conv";
  const params = new URLSearchParams(query);
  const agentId = params.get("agent");
  const conversationId = params.get("c");
  let channelsTab: ParsedRoute["channelsTab"] = "channels";
  let pluginsTab: ParsedRoute["pluginsTab"] = "plugins";
  if (route === "pairings") {
    route = "channels";
    channelsTab = "pairings";
  } else if (route === "channels" && params.get("tab") === "pairings") {
    channelsTab = "pairings";
  }
  if (route === "skills") {
    route = "plugins";
    pluginsTab = "skills";
  } else if (route === "plugins" && params.get("tab") === "skills") {
    pluginsTab = "skills";
  }
  return {
    route,
    agentId: agentId && agentId.length > 0 ? agentId : null,
    conversationId: conversationId && conversationId.length > 0 ? conversationId : null,
    channelsTab,
    pluginsTab,
  };
}

function routeToActiveNav(route: RouteId): NavId | "settings" {
  // editor page maps to agents in the sidebar (editor is a modal on agents)
  if (route === "editor") {return "agents";}
  // pairings is embedded in channels; legacy #pairings highlights 消息渠道
  if (route === "pairings") {return "channels";}
  // skills is embedded in plugins; legacy #skills highlights 插件
  if (route === "skills") {return "plugins";}
  return route;
}

function renderPage(
  route: RouteId,
  agentId: string | null,
  conversationId: string | null,
  channelsTab: ParsedRoute["channelsTab"],
  pluginsTab: ParsedRoute["pluginsTab"],
  onNav: (id: NavId | "settings") => void,
) {
  switch (route) {
    // key by conversationId so opening a different history conversation remounts
    // PageConv and re-seeds its conversationId from the prop (new = fresh state).
    case "conv":        return <PageConv key={conversationId ?? "new"} onNav={onNav} conversationId={conversationId} initialAgentId={agentId} />;
    case "agents":      return <PageAgents onNav={onNav} />;
    case "editor":      return <PageEditor onNav={onNav} agentId={agentId} />;
    case "skills":
    case "plugins":     return <PagePlugins onNav={onNav} initialTab={pluginsTab} />;
    case "schedules":   return <PageSchedules onNav={onNav} />;
    case "connections": return <PageConnections onNav={onNav} />;
    case "channels":    return <PageChannels onNav={onNav} initialTab={channelsTab} />;
    case "pairings":    return <PageChannels onNav={onNav} initialTab="pairings" />;
    case "history":     return <PageHistory onNav={onNav} />;
    case "settings":    return <PageSettings onNav={onNav} />;
  }
}

/**
 * Phase 3 plan 03-08 D-04 + Phase 4 plan 04-11 D-08 — top-level fidelity reader.
 *
 * When `?fidelity=<state>` matches a harness atom/scene state, bypass
 * AppWindow / Sidebar. Phase-3 atoms/scenes → FidelityHarness. Phase-4
 * atoms → FidelityHarness (FileExplorer / FilePreview). Phase-4 PageConv
 * scenes (conv-drawer-open / conv-preview-modal-open) → bare PageConv on
 * a full-viewport stage with RuntimeProvider (apiClient null, mock turns).
 *
 * PageConv-internal ?fidelity= branches (running-plan / empty / warn /
 * file-explorer-open / file-preview-open / default) stay on the hash route.
 */
function readHarnessFidelityState(): string | null {
  if (typeof window === "undefined") {return null;}
  const raw = new URLSearchParams(window.location.search).get("fidelity");
  if (raw === null) {return null;}
  if (
    isAtomFidelityState(raw) ||
    isSceneFidelityState(raw) ||
    isPhase4AtomFidelityState(raw) ||
    isPhase4ConvSceneFidelityState(raw) ||
    isPhase5AtomFidelityState(raw) ||
    isPhase5ConvSceneFidelityState(raw) ||
    isPhase6FidelityState(raw)
  ) {
    return raw;
  }
  return null;
}

export function App() {
  const harnessFidelity = readHarnessFidelityState();

  if (
    harnessFidelity !== null &&
    (isPhase4ConvSceneFidelityState(harnessFidelity) ||
      isPhase5ConvSceneFidelityState(harnessFidelity))
  ) {
    const composerShrinkOn = harnessFidelity === "composer-shrunk";
    return (
      <>
        <Toaster position="bottom-right" richColors closeButton />
        <RuntimeProvider>
          <div className="fidelity-stage fidelity-stage-pageconv" data-fidelity={harnessFidelity}>
            <div
              className="app-window"
              data-shell
              data-sidebar="solid"
              data-composer-shrink={composerShrinkOn ? "on" : "off"}
              style={{ width: "100%", minHeight: "100vh", display: "flex", flexDirection: "column" }}
            >
              <main className="content" style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
                <PageConv onNav={() => {}} />
              </main>
            </div>
          </div>
        </RuntimeProvider>
      </>
    );
  }

  if (harnessFidelity !== null && isPhase5AtomFidelityState(harnessFidelity)) {
    return (
      <>
        <Toaster position="bottom-right" richColors closeButton />
        <FidelityComposerHarness state={harnessFidelity} />
      </>
    );
  }

  if (
    harnessFidelity !== null &&
    (isAtomFidelityState(harnessFidelity) ||
      isSceneFidelityState(harnessFidelity) ||
      isPhase4AtomFidelityState(harnessFidelity))
  ) {
    return (
      <>
        <Toaster position="bottom-right" richColors closeButton />
        <FidelityHarness state={harnessFidelity} />
      </>
    );
  }

  return <AppRouted />;
}

function AppRouted() {
  const [parsed, setParsed] = useState<ParsedRoute>(getRouteFromHash);

  // Sync with browser hash navigation
  useEffect(() => {
    const onHashChange = () => setParsed(getRouteFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const handleNav = (id: NavId | "settings") => {
    window.location.hash = id; // nav clears agent/conversation query (= list/new semantics)
    setParsed(getRouteFromHash());
  };

  const activeNav = routeToActiveNav(parsed.route);

  return (
    <RuntimeProvider>
      <Toaster position="bottom-right" richColors closeButton />
      {/* Non-blocking 环境设置 surface — sibling of AppWindow, never wraps it,
          so the app shell stays fully interactive during Chrome provisioning. */}
      <SetupGate />
      <AppWindow>
        <Sidebar
          active={activeNav}
          onNav={handleNav}
          onCollapse={() => {
            /* no-op: sb-collapse writes store directly in Sidebar.tsx */
          }}
        />
        <main className="content">
          {renderPage(
            parsed.route,
            parsed.agentId,
            parsed.conversationId,
            parsed.channelsTab,
            parsed.pluginsTab,
            handleNav,
          )}
        </main>
      </AppWindow>
    </RuntimeProvider>
  );
}
