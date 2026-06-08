import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import {
  WORKFLOW_STREAMABLE_CANONICAL_TYPES,
  WORKFLOW_WIRE_TYPE_ALIASES,
} from "../src/v1/workflow";

const PACKAGE_ROOT = resolve(import.meta.dir, "..");
const jsonPath = resolve(PACKAGE_ROOT, "wire-contract.json");

let originalWireContract: string | null = null;

async function runExporter(...args: string[]) {
  const proc = Bun.spawn(["bun", "scripts/export-wire-contract.ts", ...args], {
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
  originalWireContract = await readFile(jsonPath, "utf8").catch(() => null);
});

afterEach(async () => {
  if (originalWireContract === null) {
    await rm(jsonPath, { force: true });
    return;
  }

  await writeFile(jsonPath, originalWireContract);
});

describe("export-wire-contract", () => {
  test("writes-deterministic-json", async () => {
    const first = await runExporter();
    expect(first.exitCode).toBe(0);

    const firstContent = await Bun.file(jsonPath).text();
    const doc = JSON.parse(firstContent);
    expect(Array.isArray(doc.events)).toBe(true);
    expect(Array.isArray(doc.non_event_schemas)).toBe(true);
    expect(firstContent).toBe(`${JSON.stringify(doc, null, 2)}\n`);

    const second = await runExporter();
    expect(second.exitCode).toBe(0);
    expect(await Bun.file(jsonPath).text()).toBe(firstContent);
  });

  test("includes-every-streamable-event", async () => {
    const result = await runExporter();
    expect(result.exitCode).toBe(0);

    const doc = JSON.parse(await Bun.file(jsonPath).text());
    for (const canonicalType of WORKFLOW_STREAMABLE_CANONICAL_TYPES) {
      const matches = doc.events.filter(
        (entry: { canonical_type: string }) => entry.canonical_type === canonicalType,
      );
      expect(matches).toHaveLength(1);
    }
  });

  test("includes-terminal-only-events", async () => {
    const result = await runExporter();
    expect(result.exitCode).toBe(0);

    const doc = JSON.parse(await Bun.file(jsonPath).text());
    const canonicalTypes = new Set(doc.events.map((entry: { canonical_type: string }) => entry.canonical_type));
    expect(canonicalTypes.has("workflow.failed")).toBe(true);
    expect(canonicalTypes.has("workflow.cancelled")).toBe(true);
    expect(canonicalTypes.has("workflow.recoverable")).toBe(true);
  });

  test("c-1-cardinality-on-completed", async () => {
    const result = await runExporter();
    expect(result.exitCode).toBe(0);

    const doc = JSON.parse(await Bun.file(jsonPath).text());
    const completed = doc.events.find(
      (entry: { canonical_type: string }) => entry.canonical_type === "workflow.sdk.completed",
    );
    expect(completed.lifted_keys).toEqual(["finalText"]);
    expect(completed.payload_fields.find((field: { name: string }) => field.name === "finalText")).toEqual({
      name: "finalText",
      type: "string",
      required: true,
      optional: false,
      nullable: false,
    });
    expect(completed.payload_fields.find((field: { name: string }) => field.name === "usage")).toEqual({
      name: "usage",
      type: "WorkflowSdkUsagePayload|null",
      required: false,
      optional: true,
      nullable: true,
    });
    expect(completed.payload_fields.some((field: { name: string }) => field.name === "text")).toBe(false);
  });

  test("field-metadata-separates-required-optional-and-nullable", async () => {
    const result = await runExporter();
    expect(result.exitCode).toBe(0);

    const doc = JSON.parse(await Bun.file(jsonPath).text());
    const proposalOption = doc.non_event_schemas.find(
      (entry: { name: string }) => entry.name === "WorkflowProposalOption",
    );
    const expectedFiles = proposalOption.fields.find(
      (field: { name: string }) => field.name === "expectedFiles",
    );
    expect(expectedFiles).toEqual({
      name: "expectedFiles",
      type: "string[]",
      required: false,
      optional: true,
      nullable: false,
    });

    const reasoningDelta = doc.events.find(
      (entry: { canonical_type: string }) => entry.canonical_type === "workflow.sdk.reasoning_delta",
    );
    const itemId = reasoningDelta.payload_fields.find(
      (field: { name: string }) => field.name === "itemId",
    );
    expect(itemId).toEqual({
      name: "itemId",
      type: "string|null",
      required: true,
      optional: false,
      nullable: true,
    });

    const textDelta = doc.events.find(
      (entry: { canonical_type: string }) => entry.canonical_type === "workflow.sdk.text_delta",
    );
    const text = textDelta.payload_fields.find((field: { name: string }) => field.name === "text");
    expect(text).toEqual({
      name: "text",
      type: "string",
      required: true,
      optional: false,
      nullable: false,
    });
  });

  test("alias-mapped-correctly", async () => {
    const result = await runExporter();
    expect(result.exitCode).toBe(0);

    const doc = JSON.parse(await Bun.file(jsonPath).text());
    for (const entry of doc.events as { canonical_type: string; wire_alias: string | null }[]) {
      expect(entry.wire_alias).toBe(WORKFLOW_WIRE_TYPE_ALIASES[entry.canonical_type] ?? null);
    }
  });

  test("streamable-flag-matches", async () => {
    const result = await runExporter();
    expect(result.exitCode).toBe(0);

    const doc = JSON.parse(await Bun.file(jsonPath).text());
    for (const entry of doc.events as { canonical_type: string; streamable: boolean }[]) {
      expect(entry.streamable).toBe(WORKFLOW_STREAMABLE_CANONICAL_TYPES.has(entry.canonical_type));
    }
  });

  test("non-event-schemas-includes-approval-request", async () => {
    const result = await runExporter();
    expect(result.exitCode).toBe(0);

    const doc = JSON.parse(await Bun.file(jsonPath).text());
    const approvalRequest = doc.non_event_schemas.find(
      (entry: { name: string }) => entry.name === "WorkflowApprovalRequest",
    );
    expect(approvalRequest).toBeDefined();
    expect(approvalRequest.fields.find((field: { name: string }) => field.name === "callId")).toEqual({
      name: "callId",
      type: "string",
      required: true,
      optional: false,
      nullable: false,
    });
    expect(approvalRequest.fields.find((field: { name: string }) => field.name === "decision")).toEqual({
      name: "decision",
      type: "WorkflowApprovalDecision",
      required: true,
      optional: false,
      nullable: false,
    });
  });

  test("check-mode-detects-staleness", async () => {
    const initial = await runExporter();
    expect(initial.exitCode).toBe(0);

    const tampered = JSON.parse(await Bun.file(jsonPath).text());
    tampered.events = tampered.events.filter(
      (entry: { canonical_type: string }) => entry.canonical_type !== "workflow.sdk.completed",
    );
    await writeFile(jsonPath, `${JSON.stringify(tampered, null, 2)}\n`);

    const result = await runExporter("--check");

    expect(result.exitCode).not.toBe(0);
    expect(result.stderr).toContain("Wire contract output is stale");
    expect(result.stderr).toContain("Run: bun run wire-contract");
  });
});
