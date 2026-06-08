import { describe, expect, test } from "bun:test";
import {
  resolveCatalogUninstallName,
  skillInstallDirName,
} from "../pageSkillsAdapter";
import type { SkillListItem } from "../../api/skills";

describe("skill catalog uninstall key", () => {
  test("skillInstallDirName uses filePath parent folder (baseDir is skills root)", () => {
    const item = {
      name: "chanxuan-offsale-check",
      description: "d",
      filePath: "/Users/me/.vulture/skills/chanxuan-offsale-check/SKILL.md",
      baseDir: "/Users/me/.vulture/skills",
      source: "profile",
      modelInvocationEnabled: true,
      userInvocable: true,
    } satisfies SkillListItem;
    expect(skillInstallDirName(item)).toBe("chanxuan-offsale-check");
  });

  test("skillInstallDirName matches catalog zip folder when frontmatter name differs", () => {
    const item = {
      name: "display-from-frontmatter",
      description: "d",
      filePath: "/profile/skills/蝉选skills-安装包/SKILL.md",
      baseDir: "/profile/skills",
      source: "profile",
      modelInvocationEnabled: true,
      userInvocable: true,
    } satisfies SkillListItem;
    expect(skillInstallDirName(item)).toBe("蝉选skills-安装包");
  });

  test("resolveCatalogUninstallName prefers install folder when names differ", () => {
    const skill = {
      name: "chanxuan-export",
      catalogDirName: "蝉选skills-安装包",
      source: "profile" as const,
    };
    const installed = new Set(["蝉选skills-安装包"]);
    expect(resolveCatalogUninstallName(skill, installed)).toBe("蝉选skills-安装包");
  });

  test("resolveCatalogUninstallName returns null for builtin", () => {
    const skill = {
      name: "read_pdf",
      catalogDirName: "read_pdf",
      source: "builtin" as const,
    };
    expect(resolveCatalogUninstallName(skill, new Set(["read_pdf"]))).toBeNull();
  });
});
