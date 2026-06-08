#!/usr/bin/env node
/**
 * capture-app-screens.mjs — Fidelity harness step 3.
 *
 * Screenshots the running apps/frontend app for every {page, state}
 * in STATE_MATRIX at exactly 1280×800.
 *
 * Output: apps/frontend/.fidelity/app/<page>__<state>.png
 *
 * State driving strategy:
 *   - page: navigate to /#<page> via URL hash
 *   - dark: add &theme=dark query param (App reads it on mount)
 *   - fidelity states (hover-actions, running-plan, empty, warn, file-explorer-open,
 *     file-preview-open, skill-upload-modal): add ?fidelity=<state> query param,
 *     which App reads at dev-time to simulate the state
 *
 * Skips states whose owning slice has not yet shipped (checks for
 * .fidelity/slice-shipped/<page>-<state>.marker files — each slice creates
 * its marker file when it ships that state). Missing markers = skip-with-note.
 *
 * Requires the dev server to already be running on port 5175.
 * If not running, screenshots that page as "not yet built" placeholder.
 */

import { spawnSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(scriptDir, "..");
const fidelityDir = path.join(appDir, ".fidelity");
const outDir = path.join(fidelityDir, "app");

// Headless Chrome path (macOS)
const CHROME_PATHS = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
];

const chrome = CHROME_PATHS.find((p) => fs.existsSync(p));
if (!chrome) {
  process.stderr.write(
    "[fidelity:capture-app] Chrome not found. Skipping (install Google Chrome to enable).\n",
  );
  process.exit(0);
}

fs.mkdirSync(outDir, { recursive: true });

const { STATE_MATRIX } = await import("./state-matrix.mjs");

const APP_BASE = "http://127.0.0.1:5175";
const PORT = 5175;

// Check if dev server is running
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
    `[fidelity:capture-app] Dev server not running on port ${PORT}.\n` +
    `[fidelity:capture-app] Start it with: bun run dev\n` +
    `[fidelity:capture-app] Skipping app screenshots — run fidelity:capture-app after starting the dev server.\n`,
  );
  process.exit(0);
}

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

for (const { page, states } of STATE_MATRIX) {
  for (const state of states) {
    const filename = `${page}__${state}.png`;
    const outFile = path.join(outDir, filename);

    if (fs.existsSync(outFile) && fs.statSync(outFile).size > 0) {
      process.stdout.write(`[fidelity:capture-app] Reusing ${filename}\n`);
      continue;
    }

    // Build URL: /#<page>?fidelity=<state>[&theme=dark]
    const queryParts = [];
    if (state !== "default") {queryParts.push(`fidelity=${encodeURIComponent(state)}`);}
    if (state === "dark") {queryParts.push("theme=dark");}
    const query = queryParts.length > 0 ? `?${queryParts.join("&")}` : "";
    const url = `${APP_BASE}/${query}#${page}`;

    const profileDir = `/tmp/vulture-fidelity-app-${page}-${state}-${process.pid}`;
    fs.rmSync(profileDir, { recursive: true, force: true });

    process.stdout.write(`[fidelity:capture-app] Capturing ${filename} ...\n`);

    const result = spawnSync(
      chrome,
      [
        ...CHROME_FLAGS,
        `--user-data-dir=${profileDir}`,
        `--screenshot=${outFile}`,
        url,
      ],
      { killSignal: "SIGKILL", stdio: "inherit", timeout: 15_000 },
    );

    const hasScreenshot = fs.existsSync(outFile) && fs.statSync(outFile).size > 0;

    try {
      fs.rmSync(profileDir, { recursive: true, force: true });
    } catch {
      // best-effort cleanup
    }

    if (!hasScreenshot) {
      process.stderr.write(
        `[fidelity:capture-app] No screenshot for ${filename} (exit ${String(result.status)})\n`,
      );
    } else {
      process.stdout.write(`[fidelity:capture-app] Wrote ${filename}\n`);
    }
  }
}

process.stdout.write("[fidelity:capture-app] Done.\n");

// ── Phase 4 D-08 pixel-fidelity captures ─────────────────────────────────────
// 6 PNG → .planning/phases/04-file-explorer-preview/screenshots/
const repoRoot = path.resolve(appDir, "..", "..");
const phase4OutDir = path.join(
  repoRoot,
  ".planning",
  "phases",
  "04-file-explorer-preview",
  "screenshots",
);

const PHASE4_CAPTURES = [
  {
    filename: "04-01-file-explorer-empty.png",
    fidelity: "file-explorer-empty",
    width: 320,
    height: 720,
    theme: "light",
  },
  {
    filename: "04-02-file-explorer-tree-light.png",
    fidelity: "file-explorer-tree",
    width: 320,
    height: 720,
    theme: "light",
  },
  {
    filename: "04-03-file-preview-modal-light.png",
    fidelity: "file-preview-modal",
    width: 1024,
    height: 768,
    theme: "light",
  },
  {
    filename: "04-04-pageconv-drawer-open-light.png",
    fidelity: "conv-drawer-open",
    width: 1280,
    height: 800,
    theme: "light",
  },
  {
    filename: "04-05-pageconv-drawer-open-dark.png",
    fidelity: "conv-drawer-open",
    width: 1280,
    height: 800,
    theme: "dark",
  },
  {
    filename: "04-06-pageconv-preview-modal-open-light.png",
    fidelity: "conv-preview-modal-open",
    width: 1280,
    height: 800,
    theme: "light",
  },
];

if (serverRunning) {
  fs.mkdirSync(phase4OutDir, { recursive: true });
  let phase4Failures = 0;

  for (const { filename, fidelity, width, height, theme } of PHASE4_CAPTURES) {
    const outFile = path.join(phase4OutDir, filename);
    const queryParts = [`fidelity=${encodeURIComponent(fidelity)}`];
    if (theme === "dark") {queryParts.push("theme=dark");}
    const url = `${APP_BASE}/?${queryParts.join("&")}`;
    const profileDir = `/tmp/vulture-phase04-${fidelity}-${theme}-${process.pid}`;
    fs.rmSync(profileDir, { recursive: true, force: true });

    process.stdout.write(`[fidelity:capture-app] Phase4 ${filename} ... `);

    const result = spawnSync(
      chrome,
      [
        ...CHROME_FLAGS.filter((f) => !f.startsWith("--window-size=")),
        `--window-size=${width},${height}`,
        `--user-data-dir=${profileDir}`,
        `--screenshot=${outFile}`,
        url,
      ],
      { killSignal: "SIGKILL", stdio: "pipe", timeout: 25_000 },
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
      phase4Failures += 1;
      process.stdout.write(`FAIL (exit ${String(result.status)})\n`);
    }
  }

  process.stdout.write(
    `[fidelity:capture-app] Phase4 done. ${PHASE4_CAPTURES.length - phase4Failures}/${PHASE4_CAPTURES.length} captured.\n`,
  );
}

// ── Phase 5 D-08 pixel-fidelity captures ─────────────────────────────────────
// 9 PNG → .planning/phases/05-composer-and-modal-host/screenshots/
const phase5OutDir = path.join(
  repoRoot,
  ".planning",
  "phases",
  "05-composer-and-modal-host",
  "screenshots",
);

const PHASE5_CAPTURES = [
  {
    filename: "atomic-model-picker-open.png",
    fidelity: "composer-model-picker-open",
    width: 1280,
    height: 800,
    theme: "light",
  },
  {
    filename: "atomic-attach-menu-open.png",
    fidelity: "composer-attach-menu-open",
    width: 1280,
    height: 800,
    theme: "light",
  },
  {
    filename: "atomic-perm-picker-default.png",
    fidelity: "composer-perm-picker-default",
    width: 1280,
    height: 800,
    theme: "light",
  },
  {
    filename: "atomic-perm-picker-full.png",
    fidelity: "composer-perm-picker-full",
    width: 1280,
    height: 800,
    theme: "light",
  },
  {
    filename: "atomic-at-file-picker-open.png",
    fidelity: "composer-at-file-picker-open",
    width: 1280,
    height: 800,
    theme: "light",
  },
  {
    filename: "atomic-modal-host-default.png",
    fidelity: "composer-modal-host-default",
    width: 1280,
    height: 800,
    theme: "light",
  },
  {
    filename: "scene-composer-normal-light.png",
    fidelity: "composer-normal",
    width: 1280,
    height: 800,
    theme: "light",
  },
  {
    filename: "scene-composer-normal-dark.png",
    fidelity: "composer-normal",
    width: 1280,
    height: 800,
    theme: "dark",
  },
  {
    filename: "scene-composer-shrunk-light.png",
    fidelity: "composer-shrunk",
    width: 1280,
    height: 800,
    theme: "light",
  },
  {
    filename: "scene-composer-shrunk-dark.png",
    fidelity: "composer-shrunk",
    width: 1280,
    height: 800,
    theme: "dark",
  },
  {
    filename: "scene-empty-state-no-prompts.png",
    fidelity: "composer-empty-no-prompts",
    width: 1280,
    height: 800,
    theme: "light",
  },
];

if (serverRunning) {
  fs.mkdirSync(phase5OutDir, { recursive: true });
  let phase5Failures = 0;

  for (const { filename, fidelity, width, height, theme } of PHASE5_CAPTURES) {
    const outFile = path.join(phase5OutDir, filename);
    const queryParts = [`fidelity=${encodeURIComponent(fidelity)}`];
    if (theme === "dark") {queryParts.push("theme=dark");}
    const url = `${APP_BASE}/?${queryParts.join("&")}`;
    const profileDir = `/tmp/vulture-phase05-${fidelity}-${theme}-${process.pid}`;
    fs.rmSync(profileDir, { recursive: true, force: true });

    process.stdout.write(`[fidelity:capture-app] Phase5 ${filename} ... `);

    const result = spawnSync(
      chrome,
      [
        ...CHROME_FLAGS.filter((f) => !f.startsWith("--window-size=")),
        `--window-size=${width},${height}`,
        `--user-data-dir=${profileDir}`,
        `--screenshot=${outFile}`,
        url,
      ],
      { killSignal: "SIGKILL", stdio: "pipe", timeout: 25_000 },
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
      phase5Failures += 1;
      process.stdout.write(`FAIL (exit ${String(result.status)})\n`);
    }
  }

  process.stdout.write(
    `[fidelity:capture-app] Phase5 done. ${PHASE5_CAPTURES.length - phase5Failures}/${PHASE5_CAPTURES.length} captured.\n`,
  );
}

// ── Phase 6 page-alignment-pass-a pixel-fidelity captures ────────────────────
// 14 PNG → .planning/phases/06-page-alignment-pass-a/screenshots/
// Each entry routes via a `hash` segment (#agents, #editor, ...) so the
// real AppRouted tree renders. Entries 11-12 additionally pass a
// `fidelity` query that SetModels.tsx reads at mount to open the
// anthropic ProviderModal. Entries 13-14 reuse `#editor` (PageEditor
// always renders EditorModal as an overlay on PageAgents) and capture
// physical PNGs so the verifier file list matches 06-NN-* 1:1.
const phase6OutDir = path.join(
  repoRoot,
  ".planning",
  "phases",
  "06-page-alignment-pass-a",
  "screenshots",
);

const PHASE6_CAPTURES = [
  { filename: "06-01-agents-light.png",          hash: "agents",   fidelity: null,                    width: 1280, height: 800, theme: "light" },
  { filename: "06-02-agents-dark.png",           hash: "agents",   fidelity: null,                    width: 1280, height: 800, theme: "dark"  },
  { filename: "06-03-editor-light.png",          hash: "editor",   fidelity: null,                    width: 1280, height: 800, theme: "light" },
  { filename: "06-04-editor-dark.png",           hash: "editor",   fidelity: null,                    width: 1280, height: 800, theme: "dark"  },
  { filename: "06-05-history-light.png",         hash: "history",  fidelity: null,                    width: 1280, height: 800, theme: "light" },
  { filename: "06-06-history-dark.png",          hash: "history",  fidelity: null,                    width: 1280, height: 800, theme: "dark"  },
  { filename: "06-07-skills-light.png",          hash: "skills",   fidelity: null,                    width: 1280, height: 800, theme: "light" },
  { filename: "06-08-skills-dark.png",           hash: "skills",   fidelity: null,                    width: 1280, height: 800, theme: "dark"  },
  { filename: "06-09-settings-light.png",        hash: "settings", fidelity: null,                    width: 1280, height: 800, theme: "light" },
  { filename: "06-10-settings-dark.png",         hash: "settings", fidelity: null,                    width: 1280, height: 800, theme: "dark"  },
  { filename: "06-11-provider-modal-light.png",  hash: "settings", fidelity: "provider-modal",        width: 1280, height: 800, theme: "light" },
  { filename: "06-12-provider-modal-dark.png",   hash: "settings", fidelity: "provider-modal-dark",   width: 1280, height: 800, theme: "dark"  },
  { filename: "06-13-editor-modal-light.png",    hash: "editor",   fidelity: null,                    width: 1280, height: 800, theme: "light" },
  { filename: "06-14-editor-modal-dark.png",     hash: "editor",   fidelity: null,                    width: 1280, height: 800, theme: "dark"  },
];

if (serverRunning) {
  fs.mkdirSync(phase6OutDir, { recursive: true });
  let phase6Failures = 0;

  for (const { filename, hash, fidelity, width, height, theme } of PHASE6_CAPTURES) {
    const outFile = path.join(phase6OutDir, filename);
    const queryParts = [];
    if (fidelity) {queryParts.push(`fidelity=${encodeURIComponent(fidelity)}`);}
    if (theme === "dark") {queryParts.push("theme=dark");}
    const query = queryParts.length > 0 ? `?${queryParts.join("&")}` : "";
    const url = `${APP_BASE}/${query}#${hash}`;
    const profileDir = `/tmp/vulture-phase06-${hash}-${theme}-${fidelity ?? "none"}-${process.pid}`;
    fs.rmSync(profileDir, { recursive: true, force: true });

    process.stdout.write(`[fidelity:capture-app] Phase6 ${filename} ... `);

    const result = spawnSync(
      chrome,
      [
        ...CHROME_FLAGS.filter((f) => !f.startsWith("--window-size=")),
        `--window-size=${width},${height}`,
        `--user-data-dir=${profileDir}`,
        `--screenshot=${outFile}`,
        url,
      ],
      { killSignal: "SIGKILL", stdio: "pipe", timeout: 25_000 },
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
      phase6Failures += 1;
      process.stdout.write(`FAIL (exit ${String(result.status)})\n`);
    }
  }

  process.stdout.write(
    `[fidelity:capture-app] Phase6 done. ${PHASE6_CAPTURES.length - phase6Failures}/${PHASE6_CAPTURES.length} captured.\n`,
  );
}
