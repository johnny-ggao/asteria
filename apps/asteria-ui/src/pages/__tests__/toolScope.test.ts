/**
 * toolScope — pure checklist <-> include/exclude diff logic (Phase 18 Plan 05 Task 1, D-01).
 *
 * Mirrors the backend resolver semantics (app/tools/tool_presets.py):
 *  - "general"  -> every builtin tool name
 *  - "readonly" -> only SAFE-risk builtin names
 *  - unknown / "" -> empty baseline (deny-all)
 *  - effective = (baseline ∪ include) − exclude; exclude wins over include
 *
 * The checklist is what-you-see-is-what-you-get: the UI shows every tool with a
 * checked state derived from the resolved effective set. Diffing the checked set
 * back against the preset baseline yields the minimal include/exclude:
 *  - checked AND outside baseline   -> include
 *  - unchecked AND inside baseline  -> exclude
 *  - checked AND inside baseline    -> neither (already in preset)
 *  - unchecked AND outside baseline -> neither (not in preset)
 */
import { test, expect, describe } from "bun:test";
import {
  presetBaseline,
  initialChecked,
  checklistToIncludeExclude,
  BUILTIN_TOOL_NAMES,
  SAFE_TOOL_NAMES,
} from "../agents/toolScope";

const ALL = BUILTIN_TOOL_NAMES;
const SAFE = SAFE_TOOL_NAMES;
// keep in sync with app/tools registry ToolRisk: 4 non-SAFE builtins
const APPROVAL = [
  "browser_eval",
  "create_profile_skill",
  "run_command",
  "write_file",
];

describe("BUILTIN/SAFE constants stay in sync with backend ToolRisk", () => {
  test("22 builtin tools, 18 safe, 4 approval", () => {
    expect(ALL.length).toBe(22);
    expect(SAFE.length).toBe(18);
    // SAFE is a strict subset of ALL
    for (const name of SAFE) {expect(ALL).toContain(name);}
    // the 4 approval tools are exactly ALL − SAFE
    const nonSafe = ALL.filter((t) => !SAFE.includes(t)).toSorted();
    expect(nonSafe).toEqual([...APPROVAL].toSorted());
  });
});

describe("presetBaseline", () => {
  test("general -> all builtin tools", () => {
    const base = presetBaseline("general", ALL, SAFE);
    expect(base.size).toBe(22);
    for (const name of ALL) {expect(base.has(name)).toBe(true);}
  });

  test("readonly -> only safe tools, approval excluded", () => {
    const base = presetBaseline("readonly", ALL, SAFE);
    expect(base.size).toBe(18);
    for (const name of SAFE) {expect(base.has(name)).toBe(true);}
    for (const name of APPROVAL) {expect(base.has(name)).toBe(false);}
  });

  test("unknown preset -> empty (deny-all, fail-closed)", () => {
    expect(presetBaseline("nope", ALL, SAFE).size).toBe(0);
  });

  test("empty preset -> empty", () => {
    expect(presetBaseline("", ALL, SAFE).size).toBe(0);
  });
});

describe("initialChecked = (baseline ∪ include) − exclude", () => {
  test("readonly with include adds beyond baseline", () => {
    const checked = initialChecked("readonly", ["write_file"], [], ALL, SAFE);
    expect(checked.has("write_file")).toBe(true);
    expect(checked.has("run_command")).toBe(false);
    // safe tools still present
    expect(checked.has("glob")).toBe(true);
  });

  test("general with exclude removes from baseline", () => {
    const checked = initialChecked("general", [], ["run_command"], ALL, SAFE);
    expect(checked.has("run_command")).toBe(false);
    expect(checked.has("write_file")).toBe(true);
    expect(checked.size).toBe(21);
  });

  test("exclude wins over include for the same tool", () => {
    const checked = initialChecked(
      "readonly",
      ["write_file"],
      ["write_file"],
      ALL,
      SAFE,
    );
    expect(checked.has("write_file")).toBe(false);
  });

  test("unknown preset with include -> only the includes", () => {
    const checked = initialChecked("nope", ["glob"], [], ALL, SAFE);
    expect(checked.size).toBe(1);
    expect(checked.has("glob")).toBe(true);
  });
});

describe("checklistToIncludeExclude", () => {
  test("checked outside baseline -> include; unchecked inside baseline -> exclude", () => {
    const baseline = presetBaseline("readonly", ALL, SAFE);
    // start from baseline, add write_file (outside), drop glob (inside)
    const checked = new Set(baseline);
    checked.add("write_file");
    checked.delete("glob");
    const { toolInclude, toolExclude } = checklistToIncludeExclude(checked, baseline);
    expect(toolInclude).toEqual(["write_file"]);
    expect(toolExclude).toEqual(["glob"]);
  });

  test("checked inside baseline and unchecked outside baseline produce no entries", () => {
    const baseline = presetBaseline("readonly", ALL, SAFE);
    // exactly the baseline checked: no diffs at all
    const checked = new Set(baseline);
    const { toolInclude, toolExclude } = checklistToIncludeExclude(checked, baseline);
    expect(toolInclude).toEqual([]);
    expect(toolExclude).toEqual([]);
  });

  test("output is deterministically sorted", () => {
    const baseline = presetBaseline("readonly", ALL, SAFE);
    const checked = new Set(baseline);
    checked.add("write_file");
    checked.add("run_command");
    checked.delete("web_fetch");
    checked.delete("glob");
    const { toolInclude, toolExclude } = checklistToIncludeExclude(checked, baseline);
    expect(toolInclude).toEqual([...toolInclude].toSorted());
    expect(toolExclude).toEqual([...toolExclude].toSorted());
    expect(toolInclude).toEqual(["run_command", "write_file"]);
    expect(toolExclude).toEqual(["glob", "web_fetch"]);
  });

  test("does not mutate inputs", () => {
    const baseline = presetBaseline("general", ALL, SAFE);
    const baselineCopy = new Set(baseline);
    const checked = new Set(baseline);
    checked.delete("run_command");
    checklistToIncludeExclude(checked, baseline);
    expect(baseline).toEqual(baselineCopy);
    expect(checked.has("run_command")).toBe(false);
  });
});

describe("round-trip: initialChecked -> checklistToIncludeExclude is lossless and minimal", () => {
  test("readonly + include/exclude survives a round trip without redundant entries", () => {
    const preset = "readonly";
    const include = ["write_file"];
    const exclude = ["glob"];
    const baseline = presetBaseline(preset, ALL, SAFE);
    const checked = initialChecked(preset, include, exclude, ALL, SAFE);
    const result = checklistToIncludeExclude(checked, baseline);
    expect(result.toolInclude).toEqual(["write_file"]);
    expect(result.toolExclude).toEqual(["glob"]);
  });

  test("general baseline with no overrides round-trips to empty diffs", () => {
    const preset = "general";
    const baseline = presetBaseline(preset, ALL, SAFE);
    const checked = initialChecked(preset, [], [], ALL, SAFE);
    const result = checklistToIncludeExclude(checked, baseline);
    expect(result.toolInclude).toEqual([]);
    expect(result.toolExclude).toEqual([]);
  });
});
