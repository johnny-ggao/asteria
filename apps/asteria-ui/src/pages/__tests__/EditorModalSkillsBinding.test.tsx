import { fireEvent, render, waitFor } from "@testing-library/react";
import { test, expect } from "bun:test";
import { RuntimeContext } from "../../runtime/runtimeContext";
import { EditorModal } from "../agents/EditorModal";

const SKILLS = [
  {
    name: "skill-creator",
    description: "builtin",
    source: "builtin",
    filePath: "/builtin/skill-creator/SKILL.md",
    baseDir: "/builtin",
    modelInvocationEnabled: true,
    userInvocable: true,
  },
  {
    name: "chanxuan-offsale-check",
    description: "profile skill",
    source: "profile",
    filePath: "/profile/skills/chanxuan-offsale-check/SKILL.md",
    baseDir: "/profile/skills",
    modelInvocationEnabled: true,
    userInvocable: true,
  },
];

function clientWithSkills() {
  let skillsPath = "";
  return {
    get: async (p: string) => {
      if (p.startsWith("/v1/skills")) {
        skillsPath = p;
        return { items: SKILLS };
      }
      if (p === "/v1/agents/coder") {
        return {
          id: "coder",
          name: "Test Agent",
          description: "",
          model: "m",
          reasoning: "medium",
          tools: [],
          toolPreset: "default",
          toolInclude: [],
          toolExclude: [],
          skills: [{ name: "skill-creator", version: "latest" }],
          workers: [],
          workspace: { id: "w1", name: "default", path: "/tmp" },
          instructions: "hi",
          avatar: "teal",
          tone: "neutral",
          createdAt: "2026-05-19T00:00:00Z",
          updatedAt: "2026-05-19T00:00:00Z",
        };
      }
      if (p === "/v1/agents/coder/files") {
        return { agentId: "coder", rootPath: "/r", corePath: "/r/.v", files: [] };
      }
      return {};
    },
    post: async () => ({}),
    postForm: async () => ({}),
    put: async () => ({}),
    patch: async () => ({}),
    delete: async () => {},
    base: "http://127.0.0.1:9000",
    token: "t",
    get lastSkillsPath() {
      return skillsPath;
    },
  };
}

function openSkillsTab(content: HTMLElement) {
  const skillsNav = Array.from(content.querySelectorAll(".ed2-nav-item")).find((node) =>
    node.textContent?.includes("技能"),
  ) as HTMLButtonElement | undefined;
  expect(skillsNav).toBeTruthy();
  fireEvent.click(skillsNav!);
}

test("skills tab main list shows only bound skills, not full catalog", async () => {
  const client = clientWithSkills();
  const { getByTestId } = render(
    <RuntimeContext.Provider
      value={{ apiClient: client as any, profile: null, agents: [], bootstrapped: true, error: null }}
    >
      <div data-testid="content" className="content" style={{ position: "relative", width: 1060, height: 800 }}>
        <EditorModal onNav={() => {}} agentId="coder" />
      </div>
    </RuntimeContext.Provider>,
  );
  const content = getByTestId("content");
  openSkillsTab(content);

  await waitFor(() => {
    expect(client.lastSkillsPath).toBe("/v1/skills");
    const pane = content.querySelector(".ed-skills-enabled-list");
    expect(pane).toBeTruthy();
    expect(pane!.textContent).toContain("skill-creator");
    expect(pane!.textContent).not.toContain("chanxuan-offsale-check");
  });
});

test("从推荐添加技能 opens picker with searchable list", async () => {
  const client = clientWithSkills();
  const { getByTestId } = render(
    <RuntimeContext.Provider
      value={{ apiClient: client as any, profile: null, agents: [], bootstrapped: true, error: null }}
    >
      <div data-testid="content" className="content" style={{ position: "relative", width: 1060, height: 800 }}>
        <EditorModal onNav={() => {}} agentId="coder" />
      </div>
    </RuntimeContext.Provider>,
  );
  const content = getByTestId("content");
  openSkillsTab(content);

  await waitFor(() => {
    expect(content.textContent).toContain("从推荐添加技能");
  });

  const addBtn = Array.from(content.querySelectorAll("button")).find((b) =>
    b.textContent?.includes("从推荐添加技能"),
  );
  fireEvent.click(addBtn!);

  await waitFor(() => {
    expect(content.querySelector(".ed-skills-picker")).toBeTruthy();
    expect(content.querySelector(".ed-skills-picker")!.textContent).toContain("chanxuan-offsale-check");
  });
});
