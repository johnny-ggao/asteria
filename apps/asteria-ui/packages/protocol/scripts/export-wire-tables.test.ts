import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import {
  WORKFLOW_STREAMABLE_CANONICAL_TYPES,
  WORKFLOW_WIRE_LIFT_KEYS,
  WORKFLOW_WIRE_TYPE_ALIASES,
} from "../src/v1/workflow";

const PACKAGE_ROOT = resolve(import.meta.dir, "..");
const jsonPath = resolve(PACKAGE_ROOT, "wire-tables.json");

let originalWireTables: string | null = null;

function buildExpectedContent(): string {
  const doc = {
    aliases: { ...WORKFLOW_WIRE_TYPE_ALIASES },
    lift_keys: Object.fromEntries(
      Object.entries(WORKFLOW_WIRE_LIFT_KEYS).map(([key, value]) => [key, [...value]]),
    ),
    streamable: [...WORKFLOW_STREAMABLE_CANONICAL_TYPES],
  };
  return `${JSON.stringify(doc, null, 2)}\n`;
}

async function runExporter(...args: string[]) {
  const proc = Bun.spawn(["bun", "scripts/export-wire-tables.ts", ...args], {
    cwd: PACKAGE_ROOT,
    stderr: "pipe",
    stdout: "pipe",
  });

  const [exitCode, stdout, stderr] = await Promise.all([
    proc.exited,
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ]);

  return { exitCode, stdout, stderr };
}

beforeEach(async () => {
  originalWireTables = await readFile(jsonPath, "utf8").catch(() => null);
});

afterEach(async () => {
  if (originalWireTables === null) {
    await rm(jsonPath, { force: true });
    return;
  }

  await writeFile(jsonPath, originalWireTables);
});

describe("export-wire-tables", () => {
  test("writes-deterministic-json", async () => {
    const result = await runExporter();

    expect(result.exitCode).toBe(0);
    const content = await Bun.file(jsonPath).text();
    expect(content).toBe(buildExpectedContent());
  });

  test("c-1-cardinality", async () => {
    const result = await runExporter();

    expect(result.exitCode).toBe(0);
    const parsed = JSON.parse(await Bun.file(jsonPath).text());
    expect(parsed.lift_keys["workflow.sdk.completed"]).toEqual(["finalText"]);
  });

  test("key-order-preserves-declaration-order", async () => {
    const result = await runExporter();

    expect(result.exitCode).toBe(0);
    const parsed = JSON.parse(await Bun.file(jsonPath).text());
    expect(Object.keys(parsed.aliases)).toEqual(Object.keys(WORKFLOW_WIRE_TYPE_ALIASES));
    expect(Object.keys(parsed.lift_keys)).toEqual(Object.keys(WORKFLOW_WIRE_LIFT_KEYS));
    expect(parsed.streamable).toEqual([...WORKFLOW_STREAMABLE_CANONICAL_TYPES]);
  });

  test("check-mode-detects-staleness", async () => {
    const tampered = JSON.parse(buildExpectedContent());
    tampered.lift_keys["workflow.sdk.completed"] = ["text"];
    await writeFile(jsonPath, `${JSON.stringify(tampered, null, 2)}\n`);

    const result = await runExporter("--check");

    expect(result.exitCode).not.toBe(0);
    expect(result.stderr).toContain("Wire tables output is stale");
    expect(result.stderr).toContain("Run: bun run wire-tables");
  });

  test("check-mode-zero-on-match", async () => {
    await writeFile(jsonPath, buildExpectedContent());

    const result = await runExporter("--check");

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe("");
  });
});
