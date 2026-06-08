import "./styles/tokens.css";
import "./styles/tokens-density.css";
import "./styles/tokens-linear.css";
import "streamdown/styles.css";
import "./styles/00-shell.css";
import "./styles/10-conv/structure.css";
import "./styles/10-conv/turn.css";
import "./styles/10-conv/streamdown-chat.css";
import "./styles/10-conv/states.css";
import "./styles/10-conv/file-explorer.css";
import "./styles/10-conv/file-preview.css";
import "./styles/10-conv/composer.css";
import "./styles/10-conv/atoms.css";
import "./styles/10-conv/context-panel.css";
import "./styles/20-pages/agents.css";
import "./styles/20-pages/history.css";
import "./styles/20-pages/skills.css";
import "./styles/20-pages/plugins.css";
import "./styles/20-pages/schedules.css";
import "./styles/20-pages/settings.css";
import "./styles/20-pages/connections.css";
import "./styles/20-pages/channels.css";
import "./styles/20-pages/pairings.css";
import "./styles/30-fidelity/harness.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";

const rootEl = document.getElementById("root");
if (!rootEl) {throw new Error("Root element #root not found");}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
