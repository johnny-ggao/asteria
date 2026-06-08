/**
 * PageSettings — 设置页 (5 sections: 通用/模型/记忆/MCP/浏览器).
 * Ported from .design-handoff/project/shared/pages-rest.jsx PageSettings().
 *
 * Trimmed: removed 通知/隐私/快捷键/关于 (removed in chat7 + brief).
 * OI-1 = DEFER: model section is static (no dual-auth modal, no real API keys).
 * Theme toggle (light/dark/system) is the only live tweak (in SetGeneral).
 *
 * Ancestor-coupled selector structure (.set2 .ed2-block, etc.) is preserved
 * via the .ed2.set2 root class, matching the design source exactly.
 */

import type { NavId } from "../shell/Sidebar";
import { SetGeneral } from "./settings/SetGeneral";
import { SetModels } from "./settings/SetModels";
import { SetMemory } from "./settings/SetMemory";
import { SetMcp } from "./settings/SetMcp";
import { SetBrowser } from "./settings/SetBrowser";
import { useState, useEffect } from "react";

type SectionId = "general" | "models" | "memory" | "mcp" | "browser";

function getSectionFromHash(): SectionId {
  const hash = window.location.hash;
  const qIdx = hash.indexOf("?");
  if (qIdx !== -1) {
    const params = new URLSearchParams(hash.slice(qIdx + 1));
    const sec = params.get("tab") || params.get("section");
    if (sec === "models" || sec === "general" || sec === "memory" || sec === "mcp" || sec === "browser") {
      return sec as SectionId;
    }
  }
  return "general";
}

const NAV: [SectionId, string, string][] = [
  ["general", "通用", "主题、字体、行为"],
  ["models", "模型", "API 提供商与默认模型"],
  ["memory", "记忆", "长期记忆与上下文"],
  ["mcp", "MCP 服务器", "本地 / 远程 MCP"],
  ["browser", "浏览器", "智能体可控制的浏览器"],
];

interface PageSettingsProps {
  onNav: (id: NavId | "settings") => void;
}

export function PageSettings({ onNav: _onNav }: PageSettingsProps) {
  const [section, setSection] = useState<SectionId>(getSectionFromHash);

  useEffect(() => {
    const onHashChange = () => {
      setSection(getSectionFromHash());
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return (
    <div className="ed2 set2">
      <div className="ed2-body">
        <nav className="ed2-nav" aria-label="设置导航">
          {NAV.map(([k, l, d]) => (
            <button
              key={k}
              className={
                "ed2-nav-item" + (section === k ? " is-active" : "")
              }
              onClick={() => setSection(k)}
            >
              <span className="ed2-nav-mark" />
              <div className="ed2-nav-text">
                <div className="ed2-nav-l">{l}</div>
                <div className="ed2-nav-d">{d}</div>
              </div>
            </button>
          ))}
          <div className="ed2-nav-foot meta-mono">所有改动会即时生效</div>
        </nav>

        <main className="ed2-main">
          {section === "general" && <SetGeneral />}
          {section === "models" && <SetModels />}
          {section === "memory" && <SetMemory />}
          {section === "mcp" && <SetMcp />}
          {section === "browser" && <SetBrowser />}
        </main>
      </div>
    </div>
  );
}
