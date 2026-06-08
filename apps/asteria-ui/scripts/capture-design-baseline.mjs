#!/usr/bin/env node
/**
 * capture-design-baseline.mjs — Fidelity harness step 2.
 *
 * Screenshots the design prototype (baseline.html) for every {page, state}
 * in STATE_MATRIX at exactly 1280×800 using headless Chrome + CDP.
 *
 * Output: apps/frontend/.fidelity/baseline/<page>__<state>.png
 *
 * Uses CDP (Chrome Remote Debugging Protocol) to wait for page load and
 * React render completion before screenshotting, instead of the less reliable
 * --virtual-time-budget + --screenshot CLI approach (which produces blank
 * 4.7KB images because JS parsing of the large self-contained baseline.html
 * doesn't complete within the virtual time budget).
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(scriptDir, "..");
const fidelityDir = path.join(appDir, ".fidelity");
const baselineHtml = path.join(fidelityDir, "baseline.html");
const outDir = path.join(fidelityDir, "baseline");

// Headless Chrome path (macOS)
const CHROME_PATHS = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
];

const chrome = CHROME_PATHS.find((p) => fs.existsSync(p));
if (!chrome) {
  process.stderr.write(
    "[fidelity:capture-baseline] Chrome not found. Skipping (install Google Chrome to enable).\n",
  );
  process.exit(0);
}

if (!fs.existsSync(baselineHtml)) {
  throw new Error(
    `Baseline HTML not found at ${baselineHtml} — run fidelity:extract first`,
  );
}

// Purge existing baseline screenshots before regenerating.
// This is REQUIRED: the hotfix-1/hotfix-2 extract corrections must produce
// fresh screenshots — any cached >30KB files from before the fix would be
// silently reused (the old reuse-if->30KB guard below would preserve them).
// We wipe the directory here so the corrected extract always regenerates
// every frame. This guarantees state/theme/page injection changes take effect.
if (fs.existsSync(outDir)) {
  fs.rmSync(outDir, { recursive: true, force: true });
  process.stdout.write("[fidelity:capture-baseline] Purged stale baseline directory, will regenerate all frames.\n");
}
fs.mkdirSync(outDir, { recursive: true });

const { STATE_MATRIX } = await import("./state-matrix.mjs");

/**
 * Find a free TCP port by binding to port 0.
 */
async function getFreePort() {
  const net = await import("node:net");
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
    server.on("error", reject);
  });
}

/**
 * Wait for Chrome's remote debugging port to become available.
 */
async function waitForDebugPort(port, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`, {
        signal: AbortSignal.timeout(1000),
      });
      if (res.ok) {return true;}
    } catch {
      // not ready yet
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Chrome debug port ${port} did not become available within ${timeoutMs}ms`);
}

/**
 * Create a CDP session over WebSocket.
 * Returns { send(method, params), close() }.
 */
async function openCdpSession(wsUrl) {
  return new Promise((resolveSession, rejectSession) => {
    const ws = new globalThis.WebSocket(wsUrl);
    let idCounter = 1;
    const pending = new Map();
    const eventHandlers = new Map();

    ws.addEventListener("open", () => {
      resolveSession({
        send(method, params = {}) {
          return new Promise((resolve, reject) => {
            const id = idCounter++;
            pending.set(id, { resolve, reject });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        on(event, handler) {
          if (eventHandlers.has(event)) {
            const existing = eventHandlers.get(event);
            eventHandlers.set(event, (p) => { existing(p); handler(p); });
          } else {
            eventHandlers.set(event, handler);
          }
        },
        close() {
          ws.close();
        },
      });
    });

    ws.addEventListener("message", (evt) => {
      const msg = JSON.parse(evt.data);
      if (msg.id !== undefined && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) {reject(new Error(msg.error.message));}
        else {resolve(msg.result);}
      } else if (msg.method) {
        const handler = eventHandlers.get(msg.method);
        if (handler) {handler(msg.params);}
      }
    });

    ws.addEventListener("error", () => {
      rejectSession(new Error("WebSocket connection failed"));
    });

    setTimeout(() => {
      if (ws.readyState !== 1 /* OPEN */) {
        rejectSession(new Error("WebSocket open timeout"));
      }
    }, 5000);
  });
}

/**
 * Capture a single page/state combination using headless Chrome + CDP.
 */
async function captureOne(page, state, outFile) {
  const queryParts = [
    `page=${encodeURIComponent(page)}`,
    `state=${encodeURIComponent(state)}`,
  ];
  if (state === "dark") {queryParts.push("theme=dark");}
  const url = `file://${baselineHtml}?${queryParts.join("&")}`;

  const debugPort = await getFreePort();
  const profileDir = `/tmp/vulture-fidelity-baseline-${page}-${state}-${process.pid}`;
  fs.rmSync(profileDir, { recursive: true, force: true });

  const chromeProc = spawn(chrome, [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-background-networking",
    "--disable-extensions",
    "--disable-features=AutofillServerCommunication,MediaRouter,OptimizationHints,Translate",
    "--disable-sync",
    "--hide-scrollbars",
    "--no-first-run",
    "--no-default-browser-check",
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${profileDir}`,
    `--window-size=1280,800`,
  ], { stdio: ["ignore", "ignore", "pipe"] });

  // Suppress Chrome's stderr noise
  chromeProc.stderr.on("data", () => {});

  let chromeCrashed = false;
  chromeProc.on("exit", () => { chromeCrashed = true; });

  const killTimer = setTimeout(() => {
    chromeProc.kill("SIGKILL");
  }, 45_000);

  try {
    await waitForDebugPort(debugPort, 12_000);

    if (chromeCrashed) {throw new Error("Chrome exited before CDP was ready");}

    // Get list of targets
    const targetsRes = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
    const targets = await targetsRes.json();

    // Find a Page target (not service worker etc)
    let target = targets.find((t) => t.type === "page");
    if (!target) {
      // Create a new tab if no page target
      const newRes = await fetch(`http://127.0.0.1:${debugPort}/json/new`);
      target = await newRes.json();
    }

    const cdp = await openCdpSession(target.webSocketDebuggerUrl);

    // Enable domains
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Network.enable");

    // Set viewport
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 800,
      deviceScaleFactor: 1,
      mobile: false,
    });

    // Navigate and wait for load + a settle period
    // We use a promise that resolves on frameStoppedLoading OR after a timeout
    const navigationDone = new Promise((resolve) => {
      // Resolve after frameStoppedLoading event
      cdp.on("Page.frameStoppedLoading", () => {
        // Extra settle time for React to render
        setTimeout(resolve, 2500);
      });
      // Safety fallback: resolve after 15s regardless
      setTimeout(resolve, 15_000);
    });

    await cdp.send("Page.navigate", { url });
    await navigationDone;

    // For hover-actions state: use CDP Input.dispatchMouseEvent to hover over
    // the first .msg-assist-wrap element so its :hover CSS rule reveals the
    // message action toolbar (MsgActions, opacity:0 → opacity:1).
    // This is a pure CSS :hover trigger — no JS state change needed.
    if (state === "hover-actions") {
      try {
        // Locate the first .msg-assist-wrap bounding box via Runtime.evaluate
        const evalResult = await cdp.send("Runtime.evaluate", {
          expression: `
            (function() {
              var el = document.querySelector('.msg-assist-wrap');
              if (!el) return null;
              var r = el.getBoundingClientRect();
              return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
            })()
          `,
          returnByValue: true,
        });
        const pos = evalResult.result && evalResult.result.value;
        if (pos && typeof pos.x === "number" && typeof pos.y === "number") {
          // Move mouse to the center of the element to trigger :hover
          await cdp.send("Input.dispatchMouseEvent", {
            type: "mouseMoved",
            x: Math.round(pos.x),
            y: Math.round(pos.y),
            button: "none",
            buttons: 0,
            modifiers: 0,
          });
          // Wait for CSS transition (90ms show delay + render frame)
          await new Promise((r) => setTimeout(r, 400));
        } else {
          process.stderr.write(
            "[fidelity:capture-baseline] hover-actions: .msg-assist-wrap not found, screenshot may not show toolbar\n",
          );
        }
      } catch (err) {
        process.stderr.write(
          `[fidelity:capture-baseline] hover-actions: mouse dispatch failed: ${err.message}\n`,
        );
      }
    }

    // Take screenshot
    const screenshotResult = await cdp.send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: false,
      clip: {
        x: 0,
        y: 0,
        width: 1280,
        height: 800,
        scale: 1,
      },
    });

    cdp.close();

    const imageBuffer = Buffer.from(screenshotResult.data, "base64");
    fs.writeFileSync(outFile, imageBuffer);

    return imageBuffer.length;
  } finally {
    clearTimeout(killTimer);
    try { chromeProc.kill("SIGKILL"); } catch { /* already dead */ }
    try {
      fs.rmSync(profileDir, { recursive: true, force: true });
    } catch {
      // best-effort
    }
  }
}

// Process each {page, state} in state matrix
for (const { page, states } of STATE_MATRIX) {
  for (const state of states) {
    const filename = `${page}__${state}.png`;
    const outFile = path.join(outDir, filename);

    // Reuse if already captured and non-blank (>30KB)
    if (fs.existsSync(outFile)) {
      const size = fs.statSync(outFile).size;
      if (size > 30_000) {
        process.stdout.write(`[fidelity:capture-baseline] Reusing ${filename} (${size} bytes)\n`);
        continue;
      }
      // Delete known-blank screenshots (< 30KB indicates blank frame)
      fs.rmSync(outFile, { force: true });
      process.stdout.write(`[fidelity:capture-baseline] Discarding blank ${filename} (${size} bytes), re-capturing\n`);
    }

    process.stdout.write(`[fidelity:capture-baseline] Capturing ${filename} ...\n`);

    try {
      const size = await captureOne(page, state, outFile);
      process.stdout.write(`[fidelity:capture-baseline] Wrote ${filename} (${size} bytes)\n`);
    } catch (err) {
      process.stderr.write(
        `[fidelity:capture-baseline] Error capturing ${filename}: ${err.message}\n`,
      );
    }
  }
}

process.stdout.write("[fidelity:capture-baseline] Done.\n");
