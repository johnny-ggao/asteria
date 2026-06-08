/**
 * toolScope — pure checklist <-> include/exclude diff logic for the agent tool
 * scope editor (Phase 18 Plan 05, D-01). React-free so it can be unit tested in
 * isolation per the project's architectural layering rules.
 *
 * The semantics mirror the backend resolver (apps/backend/app/tools/tool_presets.py):
 *  - "general"  -> every builtin tool name
 *  - "readonly" -> only SAFE-risk builtin names
 *  - unknown / "" -> empty baseline (deny-all, fail-closed)
 *  - effective = (baseline ∪ include) − exclude; exclude wins over include
 *
 * The editor shows a what-you-see-is-what-you-get checklist whose checked state is
 * the resolved effective set. Diffing the checked set back against the preset
 * baseline yields the minimal include/exclude needed to reproduce it.
 *
 * allTools/safeTools are passed in by the caller so this module never embeds the
 * tool truth in its logic — but it also exports static name constants (below) so
 * the UI has a single source for the checklist. Keep those constants in sync with
 * the backend ToolRisk metadata.
 */

/**
 * The 22 builtin tool names, mirroring apps/backend/app/tools/registry.py
 * BUILTIN_TOOLS. keep in sync with app/tools registry ToolRisk.
 */
export const BUILTIN_TOOL_NAMES: readonly string[] = [
  "add_todo",
  "browser_back",
  "browser_click",
  "browser_console",
  "browser_eval",
  "browser_get_images",
  "browser_navigate",
  "browser_press",
  "browser_screenshot",
  "browser_scroll",
  "browser_snapshot",
  "browser_type",
  "browser_vision",
  "create_profile_skill",
  "get_context_files",
  "get_memory",
  "get_session_info",
  "glob",
  "run_command",
  "set_memory",
  "web_fetch",
  "write_file",
];

/**
 * The SAFE-risk subset (everything except the 4 APPROVAL-risk builtins:
 * the page-eval escape hatch, create_profile_skill, run_command, write_file).
 * keep in sync with app/tools registry ToolRisk — the "readonly" preset
 * baseline. The APPROVAL tools are deliberately excluded from this subset.
 */
export const SAFE_TOOL_NAMES: readonly string[] = [
  "add_todo",
  "browser_back",
  "browser_click",
  "browser_console",
  "browser_get_images",
  "browser_navigate",
  "browser_press",
  "browser_screenshot",
  "browser_scroll",
  "browser_snapshot",
  "browser_type",
  "browser_vision",
  "get_context_files",
  "get_memory",
  "get_session_info",
  "glob",
  "set_memory",
  "web_fetch",
];

/**
 * Resolve a preset name into its concrete baseline tool set.
 * "general" -> all tools; "readonly" -> safe tools; anything else -> empty.
 */
export function presetBaseline(
  preset: string,
  allTools: readonly string[],
  safeTools: readonly string[],
): Set<string> {
  if (preset === "general") {return new Set(allTools);}
  if (preset === "readonly") {return new Set(safeTools);}
  return new Set();
}

/**
 * Compute the initially-checked tool set for the checklist from a stored
 * preset + include/exclude: effective = (baseline ∪ include) − exclude.
 * exclude wins over include for the same tool. Returns a new Set (immutable).
 */
export function initialChecked(
  preset: string,
  include: readonly string[],
  exclude: readonly string[],
  allTools: readonly string[],
  safeTools: readonly string[],
): Set<string> {
  const checked = presetBaseline(preset, allTools, safeTools);
  for (const name of include) {checked.add(name);}
  for (const name of exclude) {checked.delete(name);}
  return checked;
}

/**
 * Diff a checked tool set against the preset baseline into the minimal
 * include/exclude:
 *  - checked AND outside baseline   -> include
 *  - unchecked AND inside baseline  -> exclude
 * Both arrays are sorted for deterministic output. Inputs are not mutated.
 */
export function checklistToIncludeExclude(
  checked: ReadonlySet<string>,
  baseline: ReadonlySet<string>,
): { toolInclude: string[]; toolExclude: string[] } {
  const toolInclude: string[] = [];
  for (const name of checked) {
    if (!baseline.has(name)) {toolInclude.push(name);}
  }
  const toolExclude: string[] = [];
  for (const name of baseline) {
    if (!checked.has(name)) {toolExclude.push(name);}
  }
  toolInclude.sort();
  toolExclude.sort();
  return { toolInclude, toolExclude };
}
