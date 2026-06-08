#!/usr/bin/env node
/**
 * compare-screens.mjs — Fidelity harness step 4.
 *
 * For every {page, state} in STATE_MATRIX, compares:
 *   .fidelity/baseline/<page>__<state>.png  (design ground truth)
 *   .fidelity/app/<page>__<state>.png       (running app)
 *
 * Uses a REAL per-pixel RGBA diff (not just file existence like desktop-ui).
 * Fails if mismatch ratio > threshold (default 0.5%, --threshold flag overrides).
 *
 * Emits .fidelity/report.json + human summary with worst offenders.
 * Exits non-zero on any failure.
 *
 * Usage:
 *   bun run fidelity:compare
 *   bun run fidelity:compare -- --threshold 1.5
 *   bun run fidelity:compare -- --only conv:default,conv:dark --threshold 2
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(scriptDir, "..");
const fidelityDir = path.join(appDir, ".fidelity");
const baselineDir = path.join(fidelityDir, "baseline");
const appDir2 = path.join(fidelityDir, "app");
const reportPath = path.join(fidelityDir, "report.json");

// --- CLI args ---
const args = process.argv.slice(2);
const thresholdIdx = args.indexOf("--threshold");
const defaultThreshold = thresholdIdx >= 0 ? parseFloat(args[thresholdIdx + 1]) : 0.5;
const onlyIdx = args.indexOf("--only");
const onlyFilter = onlyIdx >= 0 ? args[onlyIdx + 1].split(",") : null;

const { STATE_MATRIX } = await import("./state-matrix.mjs");

// --- PNG decoder (pure Node, no deps) ---
// Reads RGBA pixel data from a PNG file using Node's built-in zlib.
// Supports 8-bit RGBA and RGB PNGs (most common from headless Chrome).

const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function readUint32BE(buf, off) {
  return ((buf[off] << 24) | (buf[off + 1] << 16) | (buf[off + 2] << 8) | buf[off + 3]) >>> 0;
}

/**
 * Minimal PNG decoder. Returns { width, height, pixels: Uint8Array(RGBA) }.
 * Throws on unsupported colour types or corrupted data.
 */
function decodePng(buffer) {
  if (!buffer.slice(0, 8).equals(PNG_SIG)) {
    throw new Error("Not a PNG file");
  }

  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colourType = 0;
  const idatChunks = [];

  let pos = 8;
  while (pos < buffer.length) {
    const len = readUint32BE(buffer, pos);
    const type = buffer.slice(pos + 4, pos + 8).toString("ascii");
    const data = buffer.slice(pos + 8, pos + 8 + len);

    if (type === "IHDR") {
      width = readUint32BE(data, 0);
      height = readUint32BE(data, 4);
      bitDepth = data[8];
      colourType = data[9];
    } else if (type === "IDAT") {
      idatChunks.push(data);
    } else if (type === "IEND") {
      break;
    }
    pos += 12 + len;
  }

  if (width === 0 || height === 0) {throw new Error("Invalid PNG: missing IHDR");}
  if (bitDepth !== 8) {throw new Error(`Unsupported bit depth: ${bitDepth}`);}

  // colourType: 2=RGB, 6=RGBA
  const hasAlpha = colourType === 6;
  const channels = hasAlpha ? 4 : 3;

  const compressed = Buffer.concat(idatChunks);
  const raw = zlib.inflateSync(compressed);

  // PNG scanlines have a filter byte prefix
  const pixels = new Uint8Array(width * height * 4);
  const stride = width * channels + 1; // +1 for filter byte

  // Previous row for filter reconstruction
  const prev = new Uint8Array(width * channels);

  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    const filter = raw[rowStart];
    const row = new Uint8Array(raw.buffer, raw.byteOffset + rowStart + 1, width * channels);
    const out = new Uint8Array(width * channels);

    for (let i = 0; i < row.length; i++) {
      const a = i >= channels ? out[i - channels] : 0;
      const b = prev[i];
      const c = i >= channels ? prev[i - channels] : 0;
      const x = row[i];

      switch (filter) {
        case 0: out[i] = x; break;
        case 1: out[i] = (x + a) & 0xff; break;
        case 2: out[i] = (x + b) & 0xff; break;
        case 3: out[i] = (x + Math.floor((a + b) / 2)) & 0xff; break;
        case 4: {
          // Paeth predictor
          const p = a + b - c;
          const pa = Math.abs(p - a);
          const pb = Math.abs(p - b);
          const pc = Math.abs(p - c);
          out[i] = (x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 0xff;
          break;
        }
        default: out[i] = x;
      }
    }
    prev.set(out);

    // Write RGBA pixels
    for (let x2 = 0; x2 < width; x2++) {
      const pi = (y * width + x2) * 4;
      const ri = x2 * channels;
      pixels[pi]     = out[ri];         // R
      pixels[pi + 1] = out[ri + 1];     // G
      pixels[pi + 2] = out[ri + 2];     // B
      pixels[pi + 3] = hasAlpha ? out[ri + 3] : 255; // A
    }
  }

  return { width, height, pixels };
}

/**
 * Computes per-pixel diff ratio between two RGBA pixel arrays.
 * A pixel is "different" if any channel differs by > tolerance (default 8/255).
 * Returns { diffRatio, diffCount, totalPixels }.
 */
function pixelDiff(pixels1, pixels2, totalPixels, tolerance = 8) {
  let diffCount = 0;
  for (let i = 0; i < totalPixels * 4; i += 4) {
    const dr = Math.abs(pixels1[i]     - pixels2[i]);
    const dg = Math.abs(pixels1[i + 1] - pixels2[i + 1]);
    const db = Math.abs(pixels1[i + 2] - pixels2[i + 2]);
    const da = Math.abs(pixels1[i + 3] - pixels2[i + 3]);
    if (dr > tolerance || dg > tolerance || db > tolerance || da > tolerance) {
      diffCount++;
    }
  }
  return {
    diffCount,
    totalPixels,
    diffRatio: (diffCount / totalPixels) * 100,
  };
}

// --- Main comparison loop ---

const results = [];
const failures = [];

for (const { page, states } of STATE_MATRIX) {
  for (const state of states) {
    const key = `${page}:${state}`;

    // Apply --only filter if present
    if (onlyFilter && !onlyFilter.includes(key)) {continue;}

    const filename = `${page}__${state}.png`;
    const baselineFile = path.join(baselineDir, filename);
    const appFile = path.join(appDir2, filename);

    // Check baseline exists
    if (!fs.existsSync(baselineFile)) {
      results.push({ key, status: "skip-no-baseline", reason: "baseline not captured yet" });
      process.stdout.write(`[fidelity:compare] SKIP ${key}: baseline not captured\n`);
      continue;
    }

    // Check app screenshot exists
    if (!fs.existsSync(appFile)) {
      results.push({ key, status: "skip-no-app", reason: "app screenshot not captured yet" });
      process.stdout.write(`[fidelity:compare] SKIP ${key}: app screenshot not captured (slice not yet shipped)\n`);
      continue;
    }

    // Decode both PNGs
    let baseline, app;
    try {
      baseline = decodePng(fs.readFileSync(baselineFile));
    } catch (err) {
      results.push({ key, status: "error", reason: `baseline decode failed: ${String(err)}` });
      failures.push(`${key}: baseline PNG decode error: ${String(err)}`);
      continue;
    }
    try {
      app = decodePng(fs.readFileSync(appFile));
    } catch (err) {
      results.push({ key, status: "error", reason: `app decode failed: ${String(err)}` });
      failures.push(`${key}: app PNG decode error: ${String(err)}`);
      continue;
    }

    // Dimension check
    if (baseline.width !== app.width || baseline.height !== app.height) {
      const reason = `size mismatch: baseline=${baseline.width}x${baseline.height} app=${app.width}x${app.height}`;
      results.push({ key, status: "fail", reason });
      failures.push(`${key}: ${reason}`);
      continue;
    }

    // Real pixel diff
    const { diffRatio, diffCount, totalPixels } = pixelDiff(
      baseline.pixels,
      app.pixels,
      baseline.width * baseline.height,
    );

    const threshold = defaultThreshold;
    const status = diffRatio <= threshold ? "pass" : "fail";
    const entry = {
      key,
      status,
      diffRatio: Math.round(diffRatio * 1000) / 1000,
      diffCount,
      totalPixels,
      threshold,
      dimensions: `${baseline.width}x${baseline.height}`,
    };
    results.push(entry);

    if (status === "pass") {
      process.stdout.write(
        `[fidelity:compare] PASS ${key}: ${entry.diffRatio.toFixed(3)}% diff (threshold ${threshold}%)\n`,
      );
    } else {
      process.stderr.write(
        `[fidelity:compare] FAIL ${key}: ${entry.diffRatio.toFixed(3)}% diff > ${threshold}% threshold (${diffCount}/${totalPixels} pixels)\n`,
      );
      failures.push(
        `${key}: ${entry.diffRatio.toFixed(3)}% diff > ${threshold}% threshold`,
      );
    }
  }
}

// Write report
const report = {
  generatedAt: new Date().toISOString(),
  threshold: defaultThreshold,
  results,
  failures,
  summary: {
    total: results.length,
    pass: results.filter((r) => r.status === "pass").length,
    fail: results.filter((r) => r.status === "fail").length,
    skip: results.filter((r) => r.status.startsWith("skip")).length,
    error: results.filter((r) => r.status === "error").length,
  },
};

fs.mkdirSync(fidelityDir, { recursive: true });
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), "utf8");
process.stdout.write(`[fidelity:compare] Report written to ${reportPath}\n`);
process.stdout.write(
  `[fidelity:compare] Summary: ${report.summary.pass} pass, ${report.summary.fail} fail, ${report.summary.skip} skip, ${report.summary.error} error\n`,
);

// Sort failures by diffRatio (worst first) for human summary
const worstFails = results
  .filter((r) => r.status === "fail")
  .toSorted((a, b) => (b.diffRatio ?? 0) - (a.diffRatio ?? 0))
  .slice(0, 10);

if (worstFails.length > 0) {
  process.stderr.write("\n[fidelity:compare] Worst offenders:\n");
  for (const r of worstFails) {
    process.stderr.write(`  ${r.key}: ${r.diffRatio?.toFixed(3)}% diff\n`);
  }
}

if (failures.length > 0) {
  process.stderr.write(`\n[fidelity:compare] FAILED (${failures.length} failures)\n`);
  process.exit(1);
}

process.stdout.write("[fidelity:compare] All comparisons passed.\n");
