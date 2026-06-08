#!/usr/bin/env bun
/**
 * extract-design-cascade.mjs — Fidelity harness step 1.
 *
 * Produces a FULLY SELF-CONTAINED, OFFLINE-RENDERABLE baseline.html at
 * apps/frontend/.fidelity/baseline.html.
 *
 * Fixes the S0b regression where:
 *   (a) React/ReactDOM/Babel were loaded via https://unpkg.com CDN — fails
 *       under headless Chrome with file:// (especially offline).
 *   (b) JSX files were included via <script src="shared/*.jsx"> relative
 *       tags — unresolvable from .fidelity/ directory.
 *   Result: every baseline screenshot was ~4.7KB blank-gray.
 *
 * Fix approach (offline, no Babel-in-browser):
 *   1. Inline 8 CSS files in cascade order as <style>.
 *   2. Inline React + ReactDOM UMD from installed node_modules (not CDN).
 *   3. Pre-transpile all 9 JSX files + the prototype's inline text/babel app
 *      script using Bun.Transpiler with classic JSX runtime
 *      (tsconfig jsx="react" => React.createElement against global React).
 *   4. Strip every CDN <script src="https://..."> and <script src="shared/...>.
 *   5. Preserve ?page=<p>&state=<s>&theme=dark query hook that
 *      capture-design-baseline.mjs drives.
 *
 * Runner: bun (required for Bun.Transpiler API).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(scriptDir, "..");
const repoRoot = path.resolve(appDir, "../..");
const designDir = path.join(repoRoot, ".design-handoff/project");
const outDir = path.join(appDir, ".fidelity");
const outFile = path.join(outDir, "baseline.html");

fs.mkdirSync(outDir, { recursive: true });

// ─── 1. Read prototype.html ───────────────────────────────────────────────

const protoPath = path.join(designDir, "prototype.html");
if (!fs.existsSync(protoPath)) {
  throw new Error(`Design prototype not found: ${protoPath}`);
}
const protoHtml = fs.readFileSync(protoPath, "utf8");

// ─── 2. Inline 8 CSS files in cascade order ──────────────────────────────

const CSS_FILES = [
  "shared/tokens.css",
  "shared/tokens-tight.css",
  "shared/pages.css",
  "shared/conv-extra.css",
  "shared/conv-extra-2.css",
  "shared/conv-extra-3.css",
  "shared/conv-extra-4.css",
  "shared/tokens-macos.css",
];

let combinedCss = "";
for (const rel of CSS_FILES) {
  const cssPath = path.join(designDir, rel);
  if (!fs.existsSync(cssPath)) {
    process.stderr.write(`[fidelity:extract] Warning: CSS file not found: ${cssPath}\n`);
    continue;
  }
  const content = fs.readFileSync(cssPath, "utf8");
  combinedCss += `\n/* === ${rel} === */\n${content}\n`;
}

// ─── 3. Locate React + ReactDOM UMD in node_modules ──────────────────────
// Bun installs packages under node_modules/.bun/<pkg@ver>/node_modules/<pkg>/
// We search for the production UMD file rather than hardcoding paths.

function findUmdFile(pkgName, umdFileName) {
  // Search strategies (in priority order):
  // 1. worktree node_modules/.bun/<pkg@ver>/node_modules/<pkg>/umd/
  // 2. worktree node_modules/<pkg>/umd/
  // 3. repo root node_modules/<pkg>/umd/
  const bunDir = path.join(appDir, "node_modules/.bun");
  if (fs.existsSync(bunDir)) {
    const entries = fs.readdirSync(bunDir).filter((e) => e.startsWith(`${pkgName}@`));
    for (const entry of entries) {
      const candidate = path.join(bunDir, entry, "node_modules", pkgName, "umd", umdFileName);
      if (fs.existsSync(candidate)) {return candidate;}
    }
  }
  const direct = path.join(appDir, "node_modules", pkgName, "umd", umdFileName);
  if (fs.existsSync(direct)) {return direct;}
  const root = path.join(repoRoot, "node_modules", pkgName, "umd", umdFileName);
  if (fs.existsSync(root)) {return root;}
  return null;
}

const reactUmdPath = findUmdFile("react", "react.production.min.js");
const reactDomUmdPath = findUmdFile("react-dom", "react-dom.production.min.js");

if (!reactUmdPath) {
  throw new Error(
    "[fidelity:extract] Cannot find react/umd/react.production.min.js in node_modules. " +
    "Run `bun install` in the worktree first.",
  );
}
if (!reactDomUmdPath) {
  throw new Error(
    "[fidelity:extract] Cannot find react-dom/umd/react-dom.production.min.js in node_modules. " +
    "Run `bun install` in the worktree first.",
  );
}

const reactUmdContent = fs.readFileSync(reactUmdPath, "utf8");
const reactDomUmdContent = fs.readFileSync(reactDomUmdPath, "utf8");

process.stdout.write(`[fidelity:extract] React UMD: ${reactUmdPath}\n`);
process.stdout.write(`[fidelity:extract] ReactDOM UMD: ${reactDomUmdPath}\n`);

// ─── 4. Pre-transpile JSX files with Bun.Transpiler (classic JSX runtime) ─
// classic runtime: jsx="react" => React.createElement (uses global React)
// NOT automatic runtime — do not produce import from "react/jsx-runtime"

const transpiler = new Bun.Transpiler({
  loader: "jsx",
  tsconfig: {
    compilerOptions: {
      jsx: "react",
      target: "ES2020",
    },
  },
});

// JSX files in the order they appear in prototype.html
// (prototype uses basenames with optional ?v= query — we match by basename)
const JSX_ORDER = [
  "shared/tweaks-panel.jsx",
  "shared/shell.jsx",
  "shared/conv-atoms.jsx",
  "shared/conv-atoms-extra.jsx",
  "shared/conv-atoms-extra2.jsx",
  "shared/pages-conv.jsx",
  "shared/turn-block.jsx",
  "shared/pages-agents-editor.jsx",
  "shared/pages-rest.jsx",
];

let transpiledJsxBlocks = "";
for (const rel of JSX_ORDER) {
  const jsxPath = path.join(designDir, rel);
  if (!fs.existsSync(jsxPath)) {
    process.stderr.write(`[fidelity:extract] Warning: JSX file not found: ${jsxPath}\n`);
    continue;
  }
  const jsxSource = fs.readFileSync(jsxPath, "utf8");
  let transpiledJs;
  try {
    transpiledJs = transpiler.transformSync(jsxSource);
  } catch (err) {
    process.stderr.write(`[fidelity:extract] Transpile error in ${rel}: ${err.message}\n`);
    throw err;
  }
  // Strip any stray import/export statements the transpiler may emit
  // (JSX design files use global scope, no ES module system)
  transpiledJs = stripImportsExports(transpiledJs);
  transpiledJsxBlocks += `\n// === ${rel} (pre-transpiled) ===\n${transpiledJs}\n`;
}

// ─── Patch PageConv convState DOM read ────────────────────────────────────
//
// PageConv reads convState via DOM: `document.querySelector('.app-window')
// .getAttribute('data-conv-state')`.
//
// Root cause: during React's INITIAL render pass, two independent issues
// prevent the DOM-query path from correctly returning the injected state:
//
//   (a) React concurrent mode: the AppShell .app-window element has not yet
//       been committed to the DOM when PageConv's component body runs, so
//       querySelector returns null.
//
//   (b) Even if AppShell HAS committed (sequential / synchronous initial render),
//       the data-conv-state attribute reflects `tweaks.convState || "normal"` at
//       the time AppShell was mounted — which IS the patched TWEAK_DEFAULTS value.
//       However Chrome CDP captures the FIRST painted frame, which may be the
//       frame before React effects re-apply data-theme/convState.
//
// Most reliable fix: ALWAYS prefer window.__FIDELITY_STATE__ when it encodes
// a specific state (empty/warn), ignoring the DOM attribute entirely.  This
// ensures the initial render branch is deterministic regardless of commit timing.
//
// Bun.Transpiler removes property-name quotes and strips outer parens from
// the short-circuit, so the generated pattern to match is one of:
//   var convState = appWin && appWin.getAttribute("data-conv-state") || "normal";
// (with var because stripImportsExports converts const → var)
transpiledJsxBlocks = transpiledJsxBlocks.replace(
  /var convState = appWin && appWin\.getAttribute\("data-conv-state"\) \|\| "normal";/,
  [
    `// Fidelity patch: use window.__FIDELITY_STATE__ first when it encodes a`,
    `// specific state, to avoid commit-timing races with the DOM attribute.`,
    `// Only empty/warn are statically renderable; other states are no-ops here.`,
    `var convState =`,
    `  (window.__FIDELITY_STATE__ === 'empty' ? 'empty' :`,
    `   window.__FIDELITY_STATE__ === 'warn'  ? 'warn'  :`,
    `   (appWin && appWin.getAttribute("data-conv-state")) || 'normal');`,
  ].join("\n"),
);

// ─── Patch PageConv railOpen (file-explorer-open) ────────────────────────
//
// PageConv reads `tweakRailOn` from `.app-window[data-conv-rail]` attribute.
// For fidelity state `file-explorer-open`, we must open the right-side
// FileExplorer drawer unconditionally — regardless of the TWEAK attribute.
//
// After stripImportsExports, the pattern is:
//   var [railOpen, setRailOpen] = React.useState(tweakRailOn);
// We replace the initial value with a conditional that forces true when the
// fidelity state requests the file explorer drawer open.
transpiledJsxBlocks = transpiledJsxBlocks.replace(
  /var \[railOpen, setRailOpen\] = React\.useState\(tweakRailOn\);/,
  [
    `// Fidelity patch: force railOpen=true for file-explorer-open state`,
    `var [railOpen, setRailOpen] = React.useState(`,
    `  window.__FIDELITY_STATE__ === 'file-explorer-open' ? true : tweakRailOn`,
    `);`,
  ].join("\n"),
);

// ─── Patch PageConv previewFile (file-preview-open) ──────────────────────
//
// PageConv keeps the file preview modal closed via `previewFile = null`.
// For fidelity state `file-preview-open`, we must initialize previewFile to
// a known file object so FilePreview renders the modal immediately.
//
// We use `{ name: '00-base.css', ext: 'CSS' }` which has an explicit entry
// in FILE_PREVIEW_SAMPLES (the first/most representative sample).
//
// After stripImportsExports:
//   var [previewFile, setPreviewFile] = React.useState(null);
transpiledJsxBlocks = transpiledJsxBlocks.replace(
  /var \[previewFile, setPreviewFile\] = React\.useState\(null\);/,
  [
    `// Fidelity patch: force previewFile open for file-preview-open state`,
    `var [previewFile, setPreviewFile] = React.useState(`,
    `  window.__FIDELITY_STATE__ === 'file-preview-open'`,
    `    ? { name: '00-base.css', ext: 'CSS' }`,
    `    : null`,
    `);`,
  ].join("\n"),
);

// ─── Patch PageConv running-plan: inject short RICH_THREAD ───────────────
//
// The full RICH_THREAD has many turns; the running turn is the last entry.
// Because of the viewport height (800px), the running turn is visible but
// the stream is scrolled, making `conv__running-plan` look identical to
// `conv__default` at the 1280×800 capture frame.
//
// Fix: when fidelity state is `running-plan`, override RICH_THREAD with a
// single-entry array containing only the running turn, so the running plan
// card with its expanded steps and spinner fills the top of the viewport.
//
// The running turn data (verbatim from RICH_THREAD in pages-conv.jsx) is
// injected as a JS literal so it is self-contained in the patched baseline.
//
// Pattern to match (in transpiled, stripped JS):
//   var RICH_THREAD = [
// We prepend a conditional override just before the first RICH_THREAD usage
// inside PageConv — specifically the `RICH_THREAD.map(` call — by replacing
// that call with an expression that selects the right thread.
//
// Strategy: wrap the RICH_THREAD.map inside PageConv with a conditional that
// substitutes a short one-turn array when __FIDELITY_STATE__ === 'running-plan'.
// We locate the unique call site: `RICH_THREAD.map((m, i) => {`
transpiledJsxBlocks = transpiledJsxBlocks.replace(
  /RICH_THREAD\.map\(\(m, i\) => \{/,
  [
    `// Fidelity patch: use a single-running-turn thread for running-plan state`,
    `(window.__FIDELITY_STATE__ === 'running-plan' ? [`,
    `  {`,
    `    type: 'turn',`,
    `    status: 'running',`,
    `    duration: '已运行 8.2s',`,
    `    plan: [`,
    `      { kind: 'think',    label: '梳理 RunTimelinePanel 的滚动容器结构', state: 'done', duration: '1.8s' },`,
    `      { kind: 'tool',     label: 'read_file', target: 'RunTimelinePanel.tsx', state: 'done', note: 'L 1-120', duration: '160ms' },`,
    `      { kind: 'edit',     label: 'edit_file', target: 'RunTimelinePanel.tsx', state: 'done', note: '+8 −2', duration: '240ms' },`,
    `      { kind: 'subagent', label: '子智能体 · verifier', agent: 'verifier', task: '截图核对 hover 滚动条 · RunTimelinePanel', state: 'running',`,
    `        log: [`,
    `          { state: 'done',    text: '读取 RunTimelinePanel.tsx', dt: '120ms' },`,
    `          { state: 'done',    text: '启动 chrome · 1280×800',   dt: '1.4s' },`,
    `          { state: 'running', text: '生成 3 档状态截图 · 2/3' },`,
    `          { state: 'pending', text: '对比 baseline 快照' },`,
    `        ]`,
    `      },`,
    `      { kind: 'tool', label: 'shell', target: 'pnpm test:visual', state: 'pending', note: '等待快照通过后运行' },`,
    `    ],`,
    `    reply: null,`,
    `  },`,
    `] : RICH_THREAD).map((m, i) => {`,
  ].join("\n"),
);

// ─── Patch PageSchedules view state (schedules:editor) ──────────────────
//
// PageSchedules uses React.useState({ mode: 'list' }) to track list vs editor view.
// For fidelity state `editor`, we initialize `view` to `{ mode: 'edit', id: 's1' }`
// so ScheduleEditor renders immediately with the first schedule pre-filled.
//
// After stripImportsExports, the pattern is:
//   var [view, setView] = React.useState({ mode: "list" });
// This is unique to PageSchedules in the entire transpiled bundle.
transpiledJsxBlocks = transpiledJsxBlocks.replace(
  /var \[view, setView\] = React\.useState\(\{ mode: "list" \}\);/,
  [
    `// Fidelity patch: open schedule editor sub-view for schedules:editor state`,
    `var [view, setView] = React.useState(`,
    `  window.__FIDELITY_STATE__ === 'editor'`,
    `    ? { mode: "edit", id: "s1" }`,
    `    : { mode: "list" }`,
    `);`,
  ].join("\n"),
);

// ─── Patch PageSkills open state (skill-upload-modal) ────────────────────
//
// PageSkills keeps the SkillDetailModal closed via `open = null`.
// For fidelity state `skill-upload-modal`, we initialize `open` to
// SKILL_DATA[0] (read_pdf, the first and most detailed skill) so the
// SkillDetailModal renders immediately without any user interaction.
//
// The uniquely-identifying context in the stripped JS is the three-line
// sequence unique to PageSkills (only function with both setQ and fileRef):
//   var [q, setQ] = React.useState("");
//   var [open, setOpen] = React.useState(null);
//   var fileRef = React.useRef(null);
// We use the open+fileRef consecutive pair as the unique anchor.
transpiledJsxBlocks = transpiledJsxBlocks.replace(
  /var \[open, setOpen\] = React\.useState\(null\);\n(\s*)var fileRef = React\.useRef\(null\);/,
  [
    `// Fidelity patch: open first skill detail modal for skill-upload-modal state`,
    `var [open, setOpen] = React.useState(`,
    `  window.__FIDELITY_STATE__ === 'skill-upload-modal' ? SKILL_DATA[0] : null`,
    `);`,
    `$1var fileRef = React.useRef(null);`,
  ].join("\n"),
);

// ─── 5. Extract + transpile the inline <script type="text/babel"> app code ─

// Match the last text/babel block (the App function at end of prototype.html)
// It doesn't have a src= attribute (it's inline)
const inlineBabelBlocks = [...protoHtml.matchAll(/<script[^>]*type="text\/babel"[^>]*>([\s\S]*?)<\/script>/g)];
const inlineAppBlocks = inlineBabelBlocks.filter((m) => !m[0].includes(' src='));

if (inlineAppBlocks.length === 0) {
  throw new Error("[fidelity:extract] Could not find inline text/babel App script in prototype.html");
}

// There should be exactly one inline babel block (the App function)
const appJsxRaw = inlineAppBlocks[inlineAppBlocks.length - 1][1];

// Patch the App JSX to read initial page/state/theme from query params.
// capture-design-baseline.mjs passes ?page=X&state=Y&theme=dark as query string.
//
// Strategy:
//   1. A synchronous IIFE runs BEFORE the App script evaluates:
//      - Sets window.location.hash = page so the App's IIFE hash-router
//        (initialPage = (() => { const h = hash... })()) reads it correctly.
//        IMPORTANT: initialPage is evaluated inside an IIFE at the time the
//        `var [page] = React.useState(initialPage)` expression is evaluated
//        (module eval time), so we must set hash BEFORE this script block runs.
//      - Sets window.__FIDELITY_STATE__ for state-driving.
//      - Sets window.__FIDELITY_THEME__ for theme-driving.
//   2. After transpilation, we string-patch the TWEAK_DEFAULTS object in the
//      generated JS to use __FIDELITY_STATE__ / __FIDELITY_THEME__ instead of
//      hardcoded values.  This makes React.useState(TWEAK_DEFAULTS) initialise
//      with the correct values so useEffect runs with the right t.theme/t.convState.
//
// NOTE: Bun.Transpiler removes quotes from object property names, so
// `"convState": "normal"` becomes `convState: "normal"` in generated JS.
// Regex patterns must NOT include the property-name quotes.
const appJsxPatched = `
// Fidelity query-hook: synchronous bootstrap — runs before App evaluation.
// Sets hash (for hash-router) and window globals (for TWEAK_DEFAULTS patching).
(function applyFidelityParams() {
  var params = new URLSearchParams(window.location.search);
  var fPage = params.get('page');
  var fState = params.get('state');
  var fTheme = params.get('theme');
  if (fPage) {
    // Set hash BEFORE the App script evaluates so the IIFE initialPage
    // computation (which reads window.location.hash) picks it up correctly.
    window.location.hash = fPage;
  }
  window.__FIDELITY_STATE__ = fState || 'default';
  // theme: 'dark' when ?theme=dark, otherwise 'light'
  window.__FIDELITY_THEME__ = (fTheme === 'dark') ? 'dark' : 'light';
  // Apply theme to <html> immediately so CSS renders correctly before React mounts.
  // We also patch TWEAK_DEFAULTS below so useEffect re-applies the same value.
  document.documentElement.setAttribute('data-theme', window.__FIDELITY_THEME__);
})();

` + appJsxRaw;

let transpiledApp;
try {
  transpiledApp = transpiler.transformSync(appJsxPatched);
} catch (err) {
  process.stderr.write(`[fidelity:extract] Transpile error in App script: ${err.message}\n`);
  throw err;
}
transpiledApp = stripImportsExports(transpiledApp);

// ─── Patch hash-router whitelist: add channels + pairings ────────────────────
//
// The prototype App IIFE initialises `initialPage` by checking whether the hash
// matches a hardcoded allowlist.  When `channels` / `pairings` are absent from
// that list, `?page=channels` or `?page=pairings` falls back to `t.startPage`
// (i.e. 'conv') and the wrong page is rendered — producing byte-identical
// baseline screenshots for channels, pairings and conv.
//
// The Bun.Transpiler strips quotes from array literals; the generated pattern is:
//   ["conv", "agents", "editor", "history", "settings", "skills", "plugins", "schedules", "connections"].includes(h)
// We extend it with "channels" and "pairings" so those pages route correctly.
transpiledApp = transpiledApp.replace(
  /\["conv", "agents", "editor", "history", "settings", "skills", "plugins", "schedules", "connections"\]\.includes\(h\)/,
  `["conv", "agents", "editor", "history", "settings", "skills", "plugins", "schedules", "connections", "channels", "pairings"].includes(h)`,
);

// ─── Patch TWEAK_DEFAULTS in the transpiled JS ─────────────────────────────
//
// Bun.Transpiler strips quotes from object property names (spec-compliant).
// So `"convState": "normal"` → `convState: "normal"`, and
//    `"theme": "light"` → `theme: "light"`.
// Patterns below match WITHOUT property-name quotes.
//
// 1. convState: map empty/warn → convState; running-plan is a no-op here
//    (it requires interaction hooks that are wired in a later slice — S2/S3).
//    The annotation below marks it explicitly so slice owners can see the gap.
transpiledApp = transpiledApp.replace(
  /convState:\s*"normal"/,
  [
    `convState: (`,
    `  window.__FIDELITY_STATE__ === 'empty' ? 'empty'`,
    `: window.__FIDELITY_STATE__ === 'warn'  ? 'warn'`,
    // running-plan, file-explorer-open, file-preview-open have no design-side
    // static trigger point in TWEAK_DEFAULTS; they require runtime interaction
    // hooks (CDP mouse events / file-explorer state). These states intentionally
    // render as 'normal' in the static baseline. Slice S2 (running plan) and
    // S4a (file explorer) must add CDP-driven capture for their states.
    `: 'normal'`,
    `)`,
  ].join(" "),
);

// 2. theme: replace hardcoded 'light' with the fidelity-param value so
//    useTweaks(TWEAK_DEFAULTS) initialises t.theme correctly and App's
//    useEffect re-applies the right data-theme after mount (preventing the
//    'light' override from fighting the bootstrap setAttribute above).
transpiledApp = transpiledApp.replace(
  /theme:\s*"light"/,
  `theme: window.__FIDELITY_THEME__`,
);

// ─── 6. Helper: strip import/export statements + convert to var ──────────

function stripImportsExports(js) {
  // Remove ES import/export lines that Bun may emit for bare identifiers.
  // The design JSX files are global-scope scripts (no module system).
  let result = js
    .replace(/^import\s+.*?;?\s*$/gm, "")
    .replace(/^export\s+default\s+/gm, "")
    .replace(/^export\s+\{[^}]*\}\s*;?\s*$/gm, "")
    .replace(/^export\s+const\s+/gm, "const ")
    .replace(/^export\s+function\s+/gm, "function ");

  // Convert top-level const/let to var.
  //
  // Rationale: the 9 JSX files are concatenated into one large <script> and
  // the App script is in another <script>. In the original prototype, each
  // <script type="text/babel"> is compiled as a separate Babel unit with its
  // own scope, so `const PixelAvatar` in one file and
  // `const { PixelAvatar } = window` in another don't conflict.
  //
  // When concatenated into a single Script compilation unit, duplicate
  // const/let declarations raise SyntaxError. Using var instead allows
  // redeclaration (later assignment wins — same semantics as prototype order).
  //
  // We use a line-based regex that targets const/let at the start of a line
  // (not inside function bodies or object literals) to avoid corrupting
  // for-loop variables etc. The JSX files use top-level const for component
  // and helper declarations; within functions they use the same var pattern
  // that Babel emits. This replacement is safe for this specific codebase.
  result = result.replace(/^([ \t]*)const\s+/gm, "$1var ");
  result = result.replace(/^([ \t]*)let\s+/gm, "$1var ");

  return result;
}

// ─── 7. Build the self-contained baseline.html ──────────────────────────

const baselineHtml = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=1280, initial-scale=1">
<title>Vulture · Fidelity Baseline (offline)</title>
<style id="design-cascade">
/* ============================================================
 * Vulture Design Cascade — 8 files inlined in cascade order
 * Resolved for locked TWEAK_DEFAULTS:
 *   density=compact  accent=warm  sidebar=glass  theme=light
 *   card=bordered    monoTags=on  convRail=on    convState=normal
 * Generated by extract-design-cascade.mjs (offline, no CDN)
 * ============================================================ */
${combinedCss}
</style>
<!-- React UMD (inlined from node_modules, no CDN) -->
<script>
${reactUmdContent}
</script>
<!-- ReactDOM UMD (inlined from node_modules, no CDN) -->
<script>
${reactDomUmdContent}
</script>
<!-- theme query-hook: must run before React to set data-theme -->
<script>
(function() {
  var params = new URLSearchParams(window.location.search);
  var theme = params.get('theme');
  if (theme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
})();
</script>
</head>
<body>
<div id="root"></div>
<!-- JSX files pre-transpiled to React.createElement (classic runtime) -->
<script>
${transpiledJsxBlocks}
</script>
<!-- App (pre-transpiled, TWEAK_DEFAULTS locked, query-hook applied) -->
<script>
${transpiledApp}
</script>
</body>
</html>`;

// ─── 8. Validate no CDN scripts remain ──────────────────────────────────

const cdnScriptRe = /<script[^>]+src=["']https?:\/\//i;
const sharedScriptRe = /<script[^>]+src=["']shared\//i;

if (cdnScriptRe.test(baselineHtml)) {
  throw new Error("[fidelity:extract] ASSERTION FAILED: baseline.html still contains CDN <script src=");
}
if (sharedScriptRe.test(baselineHtml)) {
  throw new Error("[fidelity:extract] ASSERTION FAILED: baseline.html still contains <script src='shared/");
}

fs.writeFileSync(outFile, baselineHtml, "utf8");

const sizeKb = (fs.statSync(outFile).size / 1024).toFixed(1);
process.stdout.write(`[fidelity:extract] Wrote baseline HTML to ${outFile} (${sizeKb} KB)\n`);
process.stdout.write(`[fidelity:extract] Inlined ${CSS_FILES.length} CSS files, ${JSX_ORDER.length} JSX files\n`);
process.stdout.write(`[fidelity:extract] React UMD inlined (${(reactUmdContent.length / 1024).toFixed(1)} KB)\n`);
process.stdout.write(`[fidelity:extract] ReactDOM UMD inlined (${(reactDomUmdContent.length / 1024).toFixed(1)} KB)\n`);
process.stdout.write(`[fidelity:extract] Zero CDN scripts, zero shared/ src references — PASS\n`);
