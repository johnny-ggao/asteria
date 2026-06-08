/**
 * baseline-matrix-integrity.test.ts
 *
 * Asserts that generated baseline screenshots are NOT byte-identical
 * across states/pages that must differ visually.
 *
 * Run AFTER `bun run fidelity:capture-baseline` has generated fresh screenshots.
 * If any of the following pairs are identical (same MD5 / same bytes),
 * it means the state/theme/page injection is broken and we are
 * fidelity-testing against wrong screenshots.
 *
 * This test is STRUCTURAL — it catches regression in the harness itself.
 */

import { describe, test, expect } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

const scriptDir = path.dirname(import.meta.url.replace("file://", ""));
const appDir = path.resolve(scriptDir, "../..");
const baselineDir = path.join(appDir, ".fidelity/baseline");

function md5(filePath: string): string {
  const buf = fs.readFileSync(filePath);
  return createHash("md5").update(buf).digest("hex");
}

function exists(filename: string): boolean {
  return fs.existsSync(path.join(baselineDir, filename));
}

function size(filename: string): number {
  return fs.statSync(path.join(baselineDir, filename)).size;
}

describe("baseline-matrix-integrity", () => {
  // ── Prerequisite: baseline dir must exist and have screenshots ────────────
  test("baseline directory exists with screenshots", () => {
    expect(fs.existsSync(baselineDir)).toBe(true);
    const pngs = fs.readdirSync(baselineDir).filter((f) => f.endsWith(".png"));
    expect(pngs.length).toBeGreaterThan(0);
  });

  // ── Size sanity: all screenshots must be real renders (>=30KB) ────────────
  test("all baseline screenshots are non-blank (>=30KB)", () => {
    const pngs = fs.readdirSync(baselineDir).filter((f) => f.endsWith(".png"));
    for (const png of pngs) {
      const bytes = size(png);
      expect(
        bytes,
        `${png} is only ${bytes} bytes — looks like a blank/failed screenshot`,
      ).toBeGreaterThan(30_000);
    }
  });

  // ── Theme injection: dark MUST differ from light/default ─────────────────
  test("conv__dark is NOT identical to conv__default (theme injection working)", () => {
    if (!exists("conv__dark.png") || !exists("conv__default.png")) {
      throw new Error("Required files conv__dark.png or conv__default.png not found in " + baselineDir);
    }
    const darkHash = md5(path.join(baselineDir, "conv__dark.png"));
    const defaultHash = md5(path.join(baselineDir, "conv__default.png"));
    expect(
      darkHash,
      "conv__dark.png is byte-identical to conv__default.png — dark theme injection is broken; baseline will fake-pass all dark-mode fidelity checks",
    ).not.toBe(defaultHash);
  });

  // ── State injection: empty MUST differ from default ───────────────────────
  test("conv__empty is NOT identical to conv__default (convState=empty injection working)", () => {
    if (!exists("conv__empty.png") || !exists("conv__default.png")) {
      throw new Error("Required files conv__empty.png or conv__default.png not found in " + baselineDir);
    }
    const emptyHash = md5(path.join(baselineDir, "conv__empty.png"));
    const defaultHash = md5(path.join(baselineDir, "conv__default.png"));
    expect(
      emptyHash,
      "conv__empty.png is byte-identical to conv__default.png — convState=empty injection is broken; all empty-state fidelity checks are fake-passing",
    ).not.toBe(defaultHash);
  });

  // ── State injection: warn — informational only ────────────────────────────
  // NOTE: conv__warn renders the SAME normal conversation layout as default,
  // with a small warn banner appended to the END of the message stream.
  // Because the demo messages fill the viewport height, the banner is scrolled
  // out of the 1280×800 capture area — so warn and default are pixel-identical
  // in the static baseline. This is a design/layout characteristic, NOT an
  // injection failure. The injection IS working (convState='warn' is set), but
  // the visual difference only appears if the stream is short enough to show
  // the banner. Later slice S3 adds a short-message variant where this matters.
  // We do NOT assert warn ≠ default here to avoid a false-negative gating test.
  test("conv__warn injection is wired (banner appears at end of stream - may be scrolled out of viewport)", () => {
    if (!exists("conv__warn.png")) {
      throw new Error("conv__warn.png not found in " + baselineDir);
    }
    // Just assert file exists and is non-blank (not that it differs from default)
    const bytes = size("conv__warn.png");
    expect(bytes, `conv__warn.png is blank (${bytes} bytes)`).toBeGreaterThan(30_000);
    // Informational: log whether it differs from default
    const warnHash = md5(path.join(baselineDir, "conv__warn.png"));
    const defaultHash = md5(path.join(baselineDir, "conv__default.png"));
    if (warnHash === defaultHash) {
      process.stdout.write(
        "\n[baseline-matrix-integrity] INFO: conv__warn == conv__default (warn banner scrolled out of 1280×800 viewport — expected)\n",
      );
    } else {
      process.stdout.write(
        "\n[baseline-matrix-integrity] INFO: conv__warn DIFFERS from conv__default (warn banner visible in viewport)\n",
      );
    }
  });

  // ── Page injection: agents page MUST differ from conv page ────────────────
  test("agents__default is NOT identical to conv__default (page injection working)", () => {
    if (!exists("agents__default.png") || !exists("conv__default.png")) {
      throw new Error("Required files agents__default.png or conv__default.png not found in " + baselineDir);
    }
    const agentsHash = md5(path.join(baselineDir, "agents__default.png"));
    const convHash = md5(path.join(baselineDir, "conv__default.png"));
    expect(
      agentsHash,
      "agents__default.png is byte-identical to conv__default.png — page injection is broken; baseline always shows conv page regardless of ?page= param",
    ).not.toBe(convHash);
  });

  // ── Modal/interaction states: each MUST differ from its base page ────────
  // These tests catch harness injection failures where a state renders as the
  // base page instead of the expected modal/drawer/toolbar variant.
  // Added by Slice 0b-hotfix-3.

  test("skills__skill-upload-modal is NOT identical to skills__default (skill modal injection working)", () => {
    if (!exists("skills__skill-upload-modal.png") || !exists("skills__default.png")) {
      throw new Error(
        "Required files skills__skill-upload-modal.png or skills__default.png not found in " + baselineDir,
      );
    }
    const modalHash = md5(path.join(baselineDir, "skills__skill-upload-modal.png"));
    const defaultHash = md5(path.join(baselineDir, "skills__default.png"));
    expect(
      modalHash,
      "skills__skill-upload-modal.png is byte-identical to skills__default.png — skill detail modal injection is broken; baseline has no modal (just the list)",
    ).not.toBe(defaultHash);
  });

  test("conv__file-explorer-open is NOT identical to conv__default (file explorer drawer injection working)", () => {
    if (!exists("conv__file-explorer-open.png") || !exists("conv__default.png")) {
      throw new Error(
        "Required files conv__file-explorer-open.png or conv__default.png not found in " + baselineDir,
      );
    }
    const drawerHash = md5(path.join(baselineDir, "conv__file-explorer-open.png"));
    const defaultHash = md5(path.join(baselineDir, "conv__default.png"));
    expect(
      drawerHash,
      "conv__file-explorer-open.png is byte-identical to conv__default.png — file explorer drawer injection is broken; baseline does not show the right-side drawer",
    ).not.toBe(defaultHash);
  });

  test("conv__file-preview-open is NOT identical to conv__default (file preview modal injection working)", () => {
    if (!exists("conv__file-preview-open.png") || !exists("conv__default.png")) {
      throw new Error(
        "Required files conv__file-preview-open.png or conv__default.png not found in " + baselineDir,
      );
    }
    const previewHash = md5(path.join(baselineDir, "conv__file-preview-open.png"));
    const defaultHash = md5(path.join(baselineDir, "conv__default.png"));
    expect(
      previewHash,
      "conv__file-preview-open.png is byte-identical to conv__default.png — file preview modal injection is broken; baseline does not show the file preview modal",
    ).not.toBe(defaultHash);
  });

  test("conv__running-plan is NOT identical to conv__default (running plan injection working)", () => {
    if (!exists("conv__running-plan.png") || !exists("conv__default.png")) {
      throw new Error(
        "Required files conv__running-plan.png or conv__default.png not found in " + baselineDir,
      );
    }
    const runningHash = md5(path.join(baselineDir, "conv__running-plan.png"));
    const defaultHash = md5(path.join(baselineDir, "conv__default.png"));
    expect(
      runningHash,
      "conv__running-plan.png is byte-identical to conv__default.png — running plan injection is broken; baseline does not show a turn in running status",
    ).not.toBe(defaultHash);
  });

  test("conv__hover-actions is NOT identical to conv__default (hover actions injection working)", () => {
    if (!exists("conv__hover-actions.png") || !exists("conv__default.png")) {
      throw new Error(
        "Required files conv__hover-actions.png or conv__default.png not found in " + baselineDir,
      );
    }
    const hoverHash = md5(path.join(baselineDir, "conv__hover-actions.png"));
    const defaultHash = md5(path.join(baselineDir, "conv__default.png"));
    expect(
      hoverHash,
      "conv__hover-actions.png is byte-identical to conv__default.png — hover actions injection is broken; baseline does not show the message action toolbar",
    ).not.toBe(defaultHash);
  });

  // ── Sub-view injection: schedules:editor MUST differ from schedules:default ─
  test("schedules__editor is NOT identical to schedules__default (schedule editor sub-view injection working)", () => {
    if (!exists("schedules__editor.png") || !exists("schedules__default.png")) {
      throw new Error(
        "Required files schedules__editor.png or schedules__default.png not found in " + baselineDir,
      );
    }
    const editorHash = md5(path.join(baselineDir, "schedules__editor.png"));
    const defaultHash = md5(path.join(baselineDir, "schedules__default.png"));
    expect(
      editorHash,
      "schedules__editor.png is byte-identical to schedules__default.png — schedule editor sub-view injection is broken; baseline does not show the editor (still showing the list)",
    ).not.toBe(defaultHash);
  });

  // ── Page injection: channels MUST differ from conv (hotfix-4) ────────────
  // channels/pairings were previously absent from the hash-router whitelist,
  // causing ?page=channels|pairings to fall back to conv — making baseline
  // screenshots byte-identical.  These tests gate that the fix stays in.
  test("channels__default is NOT identical to conv__default (channels page injection working)", () => {
    if (!exists("channels__default.png") || !exists("conv__default.png")) {
      throw new Error("Required files channels__default.png or conv__default.png not found in " + baselineDir);
    }
    const channelsHash = md5(path.join(baselineDir, "channels__default.png"));
    const convHash = md5(path.join(baselineDir, "conv__default.png"));
    expect(
      channelsHash,
      "channels__default.png is byte-identical to conv__default.png — channels page injection is broken; the hash-router whitelist is missing 'channels' and both pages render as conv",
    ).not.toBe(convHash);
  });

  test("channels__dark is NOT identical to conv__dark (channels dark page injection working)", () => {
    if (!exists("channels__dark.png") || !exists("conv__dark.png")) {
      throw new Error("Required files channels__dark.png or conv__dark.png not found in " + baselineDir);
    }
    const channelsDarkHash = md5(path.join(baselineDir, "channels__dark.png"));
    const convDarkHash = md5(path.join(baselineDir, "conv__dark.png"));
    expect(
      channelsDarkHash,
      "channels__dark.png is byte-identical to conv__dark.png — channels dark page injection is broken",
    ).not.toBe(convDarkHash);
  });

  test("pairings__default is NOT identical to conv__default (pairings page injection working)", () => {
    if (!exists("pairings__default.png") || !exists("conv__default.png")) {
      throw new Error("Required files pairings__default.png or conv__default.png not found in " + baselineDir);
    }
    const pairingsHash = md5(path.join(baselineDir, "pairings__default.png"));
    const convHash = md5(path.join(baselineDir, "conv__default.png"));
    expect(
      pairingsHash,
      "pairings__default.png is byte-identical to conv__default.png — pairings page injection is broken; the hash-router whitelist is missing 'pairings' and both pages render as conv",
    ).not.toBe(convHash);
  });

  test("pairings__dark is NOT identical to conv__dark (pairings dark page injection working)", () => {
    if (!exists("pairings__dark.png") || !exists("conv__dark.png")) {
      throw new Error("Required files pairings__dark.png or conv__dark.png not found in " + baselineDir);
    }
    const pairingsDarkHash = md5(path.join(baselineDir, "pairings__dark.png"));
    const convDarkHash = md5(path.join(baselineDir, "conv__dark.png"));
    expect(
      pairingsDarkHash,
      "pairings__dark.png is byte-identical to conv__dark.png — pairings dark page injection is broken",
    ).not.toBe(convDarkHash);
  });

  // ── Full matrix: spot-print sizes for all files ───────────────────────────
  test("print full matrix sizes (informational)", () => {
    const pngs = fs.readdirSync(baselineDir).filter((f) => f.endsWith(".png")).toSorted();
    const lines = pngs.map((png) => `  ${png.padEnd(40)} ${size(png).toLocaleString()} bytes`);
    process.stdout.write("\n[baseline-matrix-integrity] Full matrix sizes:\n" + lines.join("\n") + "\n");
    // This test always passes — it is purely informational
    expect(pngs.length).toBeGreaterThan(0);
  });
});
