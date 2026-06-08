import type { SkillCategoryCount, SkillListItem } from "../api/skills";

export interface SkillRow {
  id: string;
  cat: string;
  /** Display name from SKILL.md frontmatter (may differ from install folder). */
  name: string;
  /** On-disk install folder under profile/skills (used for skill-catalog uninstall). */
  catalogDirName: string;
  desc: string;
  scope: string;
  source: SkillListItem["source"];
  uses: number;
  updated: string;
  hue: string;
}

/**
 * Install folder name under profile/skills (skill-catalog uninstall key).
 * Wire `baseDir` is the skills *root*; the per-skill folder comes from `filePath`.
 */
export function skillInstallDirName(item: SkillListItem): string {
  const fromFile = item.filePath.replace(/\\/g, "/").replace(/\/SKILL\.md$/i, "");
  const leaf = fromFile.split("/").filter(Boolean).pop();
  if (leaf && leaf.length > 0 && leaf !== "skills") {return leaf;}
  const fromBase = item.baseDir.replace(/\\/g, "/").replace(/\/+$/, "");
  const baseLeaf = fromBase.split("/").filter(Boolean).pop();
  return baseLeaf && baseLeaf.length > 0 ? baseLeaf : item.name;
}

/** Catalog uninstall API key: list display name or install folder when zip name ≠ SKILL.md name. */
export function resolveCatalogUninstallName(
  skill: Pick<SkillRow, "name" | "catalogDirName" | "source">,
  installed: Set<string>,
): string | null {
  if (skill.source === "builtin") {return null;}
  if (installed.has(skill.name)) {return skill.name;}
  if (skill.catalogDirName !== skill.name && installed.has(skill.catalogDirName)) {
    return skill.catalogDirName;
  }
  return null;
}

const SOURCE_SCOPE_LABEL: Record<string, string> = {
  builtin: "内置",
  profile: "私有",
  workspace: "团队",
  "agent-core": "智能体",
  plugin: "插件",
};

const SOURCE_HUE: Record<string, string> = {
  builtin: "oklch(0.62 0.16 268)",
  profile: "oklch(0.6 0.16 145)",
  workspace: "oklch(0.6 0.14 200)",
  "agent-core": "oklch(0.62 0.18 290)",
  plugin: "oklch(0.64 0.19 25)",
};

const CATEGORY_LABEL: Record<string, string> = {
  browser: "浏览器",
  code: "代码",
  research: "研究",
  developer: "开发",
  productivity: "效率",
  other: "其他",
};

export function liveItemToRow(item: SkillListItem): SkillRow {
  const catalogDirName = skillInstallDirName(item);
  return {
    id: item.name,
    cat: item.category ?? "other",
    name: item.name,
    catalogDirName,
    desc: item.description,
    scope: SOURCE_SCOPE_LABEL[item.source] ?? item.source,
    source: item.source,
    uses: 0,
    updated: item.version ?? "",
    hue: SOURCE_HUE[item.source] ?? "oklch(0.62 0.16 268)",
  };
}

export function buildCategoryTabs(
  rows: SkillRow[],
  counts?: SkillCategoryCount[],
): { id: string; label: string }[] {
  const tabs = [{ id: "all", label: "全部" }];
  const ids = counts?.length
    ? counts.filter((c) => c.count > 0).map((c) => c.id)
    : [...new Set(rows.map((r) => r.cat))];
  for (const id of ids) {
    if (id === "all") {continue;}
    tabs.push({ id, label: CATEGORY_LABEL[id] ?? id });
  }
  return tabs;
}

export function filterRows(
  rows: SkillRow[],
  cat: string,
  q: string,
): SkillRow[] {
  return rows.filter(
    (s) =>
      (cat === "all" || s.cat === cat) &&
      (!q ||
        s.name.toLowerCase().includes(q.toLowerCase()) ||
        s.desc.toLowerCase().includes(q.toLowerCase())),
  );
}

export function formatApiError(err: unknown): string {
  if (err && typeof err === "object" && "message" in err) {
    return String((err as { message: string }).message);
  }
  return "加载失败";
}

export function getApiErrorCode(err: unknown): string {
  if (err && typeof err === "object" && "code" in err) {
    return String((err as { code: string }).code);
  }
  return "";
}
