import { STATE_MATRIX } from "../state-matrix.mjs";
import { describe, expect, test } from "bun:test";

describe("state-matrix", () => {
  test("state matrix covers all dynamic states the design defines", () => {
    const conv = STATE_MATRIX.find((m) => m.page === "conv");
    expect(conv).toBeTruthy();
    for (const s of [
      "default",
      "hover-actions",
      "running-plan",
      "empty",
      "warn",
      "dark",
      "file-explorer-open",
      "file-preview-open",
    ]) {
      expect(conv!.states).toContain(s);
    }
  });

  test("every page has at least default + dark states", () => {
    for (const m of STATE_MATRIX) {
      expect(m.states).toContain("default");
      expect(m.states).toContain("dark");
    }
  });

  test("all 10 pages are represented", () => {
    const pages = STATE_MATRIX.map((m) => m.page);
    const required = [
      "conv", "agents", "editor", "history", "settings",
      "skills", "schedules", "connections", "channels", "pairings",
    ];
    for (const p of required) {
      expect(pages).toContain(p);
    }
  });
});
