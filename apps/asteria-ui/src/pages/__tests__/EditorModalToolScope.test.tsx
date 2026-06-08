/**
 * EditorModalToolScope — agent tool-scope editor TDD (Phase 18 Plan 05 Task 2, R8/D-01).
 *
 * The editor exposes a preset dropdown (general/readonly) plus a what-you-see-is-
 * what-you-get tool checklist (reusing the existing Toggle, role="switch"). The
 * checked state initializes from the resolved effective set; toggling converts to
 * an include (checking a tool outside the preset baseline) or exclude (unchecking
 * one inside it). handleSave emits toolPreset/toolInclude/toolExclude in the dto.
 *
 * mock style matches EditorModalThinkingMode.test: a stand-in apiClient injected via
 * RuntimeContext captures the create(post)/save(patch) dto for assertions.
 */
import { fireEvent, render, waitFor } from "@testing-library/react";
import { test, expect } from "bun:test";
import { RuntimeContext } from "../../runtime/runtimeContext";
import { EditorModal } from "../agents/EditorModal";

const BASE_AGENT = {
  id: "coder",
  name: "Codebase Surgeon",
  description: "读代码库、写补丁、跑回归。",
  model: "claude-sonnet-4-5",
  reasoning: "medium",
  tools: ["read_file"],
  toolPreset: "general",
  toolInclude: [],
  toolExclude: [],
  skills: [],
  workers: [],
  workspace: { id: "w1", name: "default", path: "/tmp" },
  instructions: "你是 Codebase Surgeon。先读再写。",
  avatar: "teal",
  tone: "direct",
  author: "lin@vulture.dev",
  version: "v2.0",
  createdAt: "2026-05-19T00:00:00Z",
  updatedAt: "2026-05-19T00:00:00Z",
};

type Captured = { body: Record<string, unknown> | null };

function captureClient(captured: Captured, agent?: unknown) {
  return {
    get: async (p: string) => {
      if (agent && p === "/v1/agents/coder") {return agent;}
      if (p === "/v1/agents/coder/files")
        {return { agentId: "coder", rootPath: "/r", corePath: "/r/.v", files: [] };}
      return {};
    },
    post: async (_p: string, body: Record<string, unknown>) => {
      captured.body = body;
      return agent ?? BASE_AGENT;
    },
    patch: async (_p: string, body: Record<string, unknown>) => {
      captured.body = body;
      return agent ?? BASE_AGENT;
    },
    postForm: async () => ({}),
    put: async () => ({}),
    delete: async () => {},
    base: "http://127.0.0.1:9000",
    token: "t",
  } as any;
}

const rt = (apiClient: any) => ({
  apiClient,
  profile: null,
  agents: [],
  bootstrapped: true,
  error: null,
});

function Content({ children }: { children: React.ReactNode }) {
  return (
    <div
      data-testid="content"
      className="content"
      style={{ position: "relative", width: 1060, height: 800 }}
    >
      {children}
    </div>
  );
}

// The preset <select> carries data-testid="tool-preset-select".
function findPresetSelect(content: HTMLElement): HTMLSelectElement {
  const sel = content.querySelector(
    '[data-testid="tool-preset-select"]',
  );
  expect(sel).toBeTruthy();
  return sel!;
}

// Each tool row carries data-tool="<name>" and contains a role="switch".
function findToolSwitch(content: HTMLElement, name: string): HTMLElement {
  const row = content.querySelector(`[data-tool="${name}"]`);
  expect(row).toBeTruthy();
  const sw = row!.querySelector('[role="switch"]');
  expect(sw).toBeTruthy();
  return sw!;
}

function openToolsTab(content: HTMLElement) {
  const toolsNav = Array.from(content.querySelectorAll(".ed2-nav-item")).find((node) =>
    node.textContent?.includes("工具"),
  ) as HTMLButtonElement | undefined;
  expect(toolsNav).toBeTruthy();
  fireEvent.click(toolsNav!);
}

function fillRequired(content: HTMLElement) {
  const nameInput = Array.from(content.querySelectorAll("input")).find((i) =>
    i.placeholder.includes("名字"),
  ) as HTMLInputElement;
  fireEvent.change(nameInput, { target: { value: "工具体" } });
  const personaTextarea = content.querySelector("textarea") as HTMLTextAreaElement;
  fireEvent.change(personaTextarea, { target: { value: "系统提示词" } });
}

function clickSave(content: HTMLElement) {
  const save = Array.from(content.querySelectorAll(".ed2-bar .btn")).find(
    (b) => b.textContent?.trim() === "保存",
  ) as HTMLButtonElement;
  fireEvent.click(save);
}

test("选 readonly:SAFE 工具勾选、APPROVAL 未勾", () => {
  const captured: Captured = { body: null };
  const { getByTestId } = render(
    <RuntimeContext.Provider value={rt(captureClient(captured))}>
      <Content>
        <EditorModal onNav={() => {}} agentId={null} />
      </Content>
    </RuntimeContext.Provider>,
  );
  const content = getByTestId("content");
  expect(content.querySelector('[data-testid="tool-preset-select"]')).toBeNull();
  openToolsTab(content);
  fireEvent.change(findPresetSelect(content), { target: { value: "readonly" } });
  // SAFE tool checked
  expect(findToolSwitch(content, "glob").getAttribute("aria-checked")).toBe("true");
  // APPROVAL tools unchecked
  expect(findToolSwitch(content, "write_file").getAttribute("aria-checked")).toBe("false");
  expect(findToolSwitch(content, "run_command").getAttribute("aria-checked")).toBe("false");
});

test("readonly 下勾上 write_file 保存:dto.toolPreset===readonly 且 toolInclude 含 write_file", async () => {
  const captured: Captured = { body: null };
  const { getByTestId } = render(
    <RuntimeContext.Provider value={rt(captureClient(captured))}>
      <Content>
        <EditorModal onNav={() => {}} agentId={null} />
      </Content>
    </RuntimeContext.Provider>,
  );
  const content = getByTestId("content");
  fillRequired(content);
  openToolsTab(content);
  fireEvent.change(findPresetSelect(content), { target: { value: "readonly" } });
  fireEvent.click(findToolSwitch(content, "write_file"));
  clickSave(content);

  await waitFor(() => {
    expect(captured.body).toBeTruthy();
    expect(captured.body!.toolPreset).toBe("readonly");
    expect(captured.body!.toolInclude).toContain("write_file");
    // unchecked APPROVAL tools are outside baseline so they are NOT excludes
    expect(captured.body!.toolExclude).toEqual([]);
  });
});

test("general 下取消 run_command 保存:dto.toolExclude 含 run_command", async () => {
  const captured: Captured = { body: null };
  const { getByTestId } = render(
    <RuntimeContext.Provider value={rt(captureClient(captured))}>
      <Content>
        <EditorModal onNav={() => {}} agentId={null} />
      </Content>
    </RuntimeContext.Provider>,
  );
  const content = getByTestId("content");
  fillRequired(content);
  openToolsTab(content);
  // default preset is general; uncheck run_command
  expect(findPresetSelect(content).value).toBe("general");
  fireEvent.click(findToolSwitch(content, "run_command"));
  clickSave(content);

  await waitFor(() => {
    expect(captured.body).toBeTruthy();
    expect(captured.body!.toolPreset).toBe("general");
    expect(captured.body!.toolExclude).toContain("run_command");
    expect(captured.body!.toolInclude).toEqual([]);
  });
});

test("载入 readonly+include/exclude 的 agent:清单初始勾选反映存储", async () => {
  const captured: Captured = { body: null };
  const agent = {
    ...BASE_AGENT,
    toolPreset: "readonly",
    toolInclude: ["write_file"],
    toolExclude: ["glob"],
  };
  const { getByTestId } = render(
    <RuntimeContext.Provider value={rt(captureClient(captured, agent))}>
      <Content>
        <EditorModal onNav={() => {}} agentId="coder" />
      </Content>
    </RuntimeContext.Provider>,
  );
  const content = getByTestId("content");
  await waitFor(() => {
    expect(content.querySelector(".ed2-crumb")?.textContent).toContain("Codebase Surgeon");
  });
  openToolsTab(content);
  await waitFor(() => {
    expect(findPresetSelect(content).value).toBe("readonly");
  });
  // include adds write_file beyond the safe baseline
  expect(findToolSwitch(content, "write_file").getAttribute("aria-checked")).toBe("true");
  // exclude removes glob from the safe baseline
  expect(findToolSwitch(content, "glob").getAttribute("aria-checked")).toBe("false");
  // a normal safe tool remains checked
  expect(findToolSwitch(content, "web_fetch").getAttribute("aria-checked")).toBe("true");
});

test("切换 preset 重置为新 baseline:general->readonly 后 APPROVAL 工具变未勾", () => {
  const captured: Captured = { body: null };
  const { getByTestId } = render(
    <RuntimeContext.Provider value={rt(captureClient(captured))}>
      <Content>
        <EditorModal onNav={() => {}} agentId={null} />
      </Content>
    </RuntimeContext.Provider>,
  );
  const content = getByTestId("content");
  openToolsTab(content);
  // general: write_file checked
  expect(findToolSwitch(content, "write_file").getAttribute("aria-checked")).toBe("true");
  fireEvent.change(findPresetSelect(content), { target: { value: "readonly" } });
  expect(findToolSwitch(content, "write_file").getAttribute("aria-checked")).toBe("false");
});
