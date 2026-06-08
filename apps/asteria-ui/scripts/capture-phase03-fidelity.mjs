#!/usr/bin/env node
/**
 * capture-phase03-fidelity.mjs — Phase 3 plan 03-08 D-04 pixel-fidelity capture.
 *
 * Drives headless Chrome at 1280x800 against a running vite dev server
 * (127.0.0.1:5175) for each Phase-3 atom/scene state, writing exactly
 * 10 PNG files (4 atom + 6 scene).
 *
 * Each capture URL form:
 *   http://127.0.0.1:5175/?fidelity=<state>
 * App.tsx top-level fidelity reader recognises the state and renders
 * <FidelityHarness state={...}/> with no surrounding chrome.
 *
 * Output:
 *   .planning/phases/03-page-conv-plan-reply/screenshots/atom-<name>-light.png  (x4)
 *   .planning/phases/03-page-conv-plan-reply/screenshots/scene-<name>-light.png (x6)
 *
 * Requires:
 *   - vite dev server already running on 127.0.0.1:5175
 *   - macOS Chrome installed at /Applications/Google Chrome.app
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(scriptDir, "..");
const repoRoot = path.resolve(appDir, "..", "..");
const outDir = path.join(
  repoRoot,
  ".planning",
  "phases",
  "03-page-conv-plan-reply",
  "screenshots",
);

const CHROME_PATHS = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
];
const chrome = CHROME_PATHS.find((p) => fs.existsSync(p));
if (!chrome) {
  process.stderr.write("[capture-phase03] Chrome not found.\n");
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });

const APP_BASE = process.env.VULTURE_FIDELITY_BASE ?? "http://127.0.0.1:5175";

async function isDevServerRunning() {
  try {
    const res = await fetch(`${APP_BASE}/`, { signal: AbortSignal.timeout(2000) });
    return res.status < 500;
  } catch {
    return false;
  }
}

const serverRunning = await isDevServerRunning();
if (!serverRunning) {
  process.stderr.write(
    `[capture-phase03] vite dev server not running on ${APP_BASE}\n` +
      `[capture-phase03] start with: bun --filter @vulture/frontend dev\n`,
  );
  process.exit(2);
}

const CAPTURES = [
  { name: "atom-msg-actions-light", state: "msg-actions" },
  { name: "atom-cursor-light", state: "cursor" },
  { name: "atom-thinking-light", state: "thinking" },
  { name: "atom-msg-user-bubble-light", state: "user-bubble" },
  { name: "scene-running-turn-light", state: "running-turn" },
  { name: "scene-done-turn-light", state: "done-turn" },
  { name: "scene-user-turn-with-skill-light", state: "user-turn-with-skill" },
  { name: "scene-streaming-cursor-light", state: "streaming-cursor" },
  { name: "scene-thinking-open-light", state: "thinking-open" },
  { name: "scene-multi-step-plan-light", state: "multi-step-plan" },
];

const CHROME_FLAGS = [
  "--headless=new",
  "--disable-gpu",
  "--disable-background-networking",
  "--disable-breakpad",
  "--disable-component-update",
  "--disable-crash-reporter",
  "--disable-default-apps",
  "--disable-dev-shm-usage",
  "--disable-extensions",
  "--disable-features=AutofillServerCommunication,MediaRouter,OptimizationHints,Translate",
  "--disable-sync",
  "--hide-scrollbars",
  "--metrics-recording-only",
  "--no-default-browser-check",
  "--no-first-run",
  "--run-all-compositor-stages-before-draw",
  "--window-size=1280,800",
  "--virtual-time-budget=10000",
];

let failures = 0;

for (const { name, state } of CAPTURES) {
  const outFile = path.join(outDir, `${name}.png`);
  const url = `${APP_BASE}/?fidelity=${encodeURIComponent(state)}`;
  const profileDir = `/tmp/vulture-phase03-${state}-${process.pid}`;
  fs.rmSync(profileDir, { recursive: true, force: true });

  process.stdout.write(`[capture-phase03] ${name}.png ... `);
  const result = spawnSync(
    chrome,
    [
      ...CHROME_FLAGS,
      `--user-data-dir=${profileDir}`,
      `--screenshot=${outFile}`,
      url,
    ],
    { killSignal: "SIGKILL", stdio: "pipe", timeout: 20_000 },
  );

  const ok = fs.existsSync(outFile) && fs.statSync(outFile).size > 0;
  try {
    fs.rmSync(profileDir, { recursive: true, force: true });
  } catch {
    /* best-effort */
  }

  if (ok) {
    process.stdout.write(`OK (${fs.statSync(outFile).size} bytes)\n`);
  } else {
    failures += 1;
    process.stdout.write(`FAIL (exit ${String(result.status)})\n`);
  }
}

process.stdout.write(
  `[capture-phase03] Done. ${CAPTURES.length - failures}/${CAPTURES.length} captured.\n`,
);
process.exit(failures === 0 ? 0 : 3);
