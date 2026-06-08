/**
 * planStepHelpers.ts
 *
 * Pure helpers shared by the two PlanStep fold projections: partsToTurnProps
 * (live SSE RunEvent[]) and messagePartsToPlan (persisted MessagePartDto[]).
 * Extracted to one module so tool-name classification and arg/target/duration
 * formatting cannot drift between the live and history views of the same run.
 */

import type { StepKind } from "../turn/types";

const EDIT_TOOL_NAMES = new Set([
  "writeFile",
  "editFile",
  "write_file",
  "edit_file",
  "strReplace",
  "str_replace",
  "create_file",
  "createFile",
  "patch",
  "applyPatch",
  "apply_patch",
]);

const WEBSEARCH_TOOL_NAMES = new Set([
  "webSearch",
  "web_search",
  "search",
  "browserSearch",
  "browser_search",
  "mcp_search",
]);

const SUBAGENT_TOOL_NAMES = new Set([
  "spawn_subagent",
  "subagent",
  "delegate",
  "runSubagent",
  "run_subagent",
]);

const PARALLEL_TOOL_NAMES = new Set([
  "parallel",
  "parallelRun",
  "parallel_run",
  "batch",
]);

const RETRY_TOOL_NAMES = new Set(["retry", "retryTool", "retry_tool"]);

const TODO_TOOL_NAMES = new Set([
  "todo",
  "updateTodo",
  "update_todo",
  "todoUpdate",
  "todo_update",
  "writeTodo",
  "write_todo",
]);

/** Classify a tool name into the PlanStep kind shared by both fold projections. */
export function toolKind(toolName: string): StepKind {
  const normalized = toolName.toLowerCase();
  if (
    EDIT_TOOL_NAMES.has(toolName) ||
    normalized.includes("write") ||
    normalized.includes("edit") ||
    normalized.includes("patch")
  ) {
    return "edit";
  }
  if (
    WEBSEARCH_TOOL_NAMES.has(toolName) ||
    normalized.includes("search") ||
    normalized.includes("browse")
  ) {
    return "websearch";
  }
  if (
    SUBAGENT_TOOL_NAMES.has(toolName) ||
    normalized.includes("subagent") ||
    normalized.includes("delegate")
  ) {
    return "subagent";
  }
  if (
    PARALLEL_TOOL_NAMES.has(toolName) ||
    normalized.includes("parallel") ||
    normalized.includes("batch")
  ) {
    return "parallel";
  }
  if (RETRY_TOOL_NAMES.has(toolName) || normalized.includes("retry")) {
    return "retry";
  }
  if (TODO_TOOL_NAMES.has(toolName) || normalized.includes("todo")) {
    return "todo";
  }
  return "tool";
}

/** Serialize a tool arg/result value for display (raw when already a string, else JSON). */
export function safeJsonString(value: unknown): string | undefined {
  if (value === undefined || value === null) {return undefined;}
  if (typeof value === "string") {return value;}
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/** Pull a human-meaningful target (path/file/url/target/name) out of a tool input object. */
export function extractTarget(input: unknown): string | undefined {
  if (input === null || typeof input !== "object") {return undefined;}
  const obj = input as Record<string, unknown>;
  const candidate = obj.path ?? obj.file ?? obj.url ?? obj.target ?? obj.name;
  return typeof candidate === "string" ? candidate : undefined;
}

/** Format a millisecond duration as a compact human string ("42ms" / "2.3s"). */
export function formatDuration(ms: number): string {
  if (ms < 1000) {return `${ms}ms`;}
  const seconds = Math.round(ms / 100) / 10;
  return `${seconds}s`;
}
