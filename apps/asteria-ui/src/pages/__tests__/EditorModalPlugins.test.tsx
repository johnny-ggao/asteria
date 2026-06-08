import { fireEvent, render, waitFor } from "@testing-library/react";
import { test, expect } from "bun:test";
import { RuntimeContext } from "../../runtime/runtimeContext";
import { EditorModal } from "../agents/EditorModal";

function plugin(id: string, name: string, enabled: boolean) {
  return {
    id,
    name,
    version: "1",
    description: `${name} desc`,
    author: "",
    icon: null,
    category: "",
    tags: [],
    source: "user",
    enabled,
    error: null,
    contributions: { skills: true, mcp: false, prompt: false },
  };
}

const PLUGINS = {
  items: [
    plugin("alpha", "Alpha", true),
    plugin("beta", "Beta", true),
    plugin("gamma", "Gamma", false), // globally disabled → not offered
  ],
};

function makeClient(agentPlugins: string[] | null | undefined) {
  const calls: { patchBody?: any } = {};
  const agent: any = {
    id: "coder", name: "Test", description: "", model: "m", reasoning: "medium",
    tools: [], toolPreset: "general", toolInclude: [], toolExclude: [],
    skills: [], workers: [], workspace: { id: "w1", name: "default", path: "/tmp" },
    instructions: "hi", avatar: "teal", tone: "neutral",
    createdAt: "2026-05-19T00:00:00Z", updatedAt: "2026-05-19T00:00:00Z",
  };
  if (agentPlugins !== undefined) {agent.plugins = agentPlugins;}
  return {
    calls,
    get: async (p: string) => {
      if (p.startsWith("/v1/plugins")) {return PLUGINS;}
      if (p === "/v1/agents/coder") {return agent;}
      if (p === "/v1/agents/coder/files") {
        return { agentId: "coder", rootPath: "/r", corePath: "/r/.v", files: [] };
      }
      return {};
    },
    post: async () => ({}),
    postForm: async () => ({}),
    put: async () => ({}),
    patch: async (_p: string, body: any) => {
      calls.patchBody = body;
      return { ...agent, ...body };
    },
    delete: async () => {},
    base: "http://127.0.0.1:9000",
    token: "t",
  };
}

function openPluginsTab(content: HTMLElement) {
  const nav = Array.from(content.querySelectorAll(".ed2-nav-item")).find((n) =>
    n.textContent?.includes("插件"),
  ) as HTMLButtonElement | undefined;
  expect(nav).toBeTruthy();
  fireEvent.click(nav!);
}

function renderEditor(client: any) {
  return render(
    <RuntimeContext.Provider
      value={{ apiClient: client, profile: null, agents: [], bootstrapped: true, error: null } as any}
    >
      <div data-testid="content" className="content" style={{ position: "relative", width: 1060, height: 800 }}>
        <EditorModal onNav={() => {}} agentId="coder" />
      </div>
    </RuntimeContext.Provider>,
  );
}

test("plugins tab lists enabled plugins; an unconfigured agent defaults to all-on", async () => {
  const client = makeClient(undefined); // no plugins field ⇒ unconfigured
  const { getByTestId } = renderEditor(client);
  const content = getByTestId("content");
  openPluginsTab(content);

  await waitFor(() => {
    expect(content.textContent).toContain("Alpha");
    expect(content.textContent).toContain("Beta");
  });
  // a globally-disabled plugin is not offered
  expect(content.textContent).not.toContain("Gamma");
  // unconfigured ⇒ every toggle on (inherit all)
  const toggles = content.querySelectorAll(".tog");
  expect(toggles.length).toBe(2);
  toggles.forEach((t) => expect(t.classList.contains("is-on")).toBe(true));
});

test("toggling a plugin off saves an explicit allowlist without it", async () => {
  const client = makeClient(undefined);
  const { getByTestId } = renderEditor(client);
  const content = getByTestId("content");
  openPluginsTab(content);

  await waitFor(() => expect(content.textContent).toContain("Alpha"));

  // toggle Alpha (first) off — freezes the null all-on into an explicit list
  fireEvent.click(Array.from(content.querySelectorAll(".tog"))[0]);

  const saveBtn = Array.from(content.querySelectorAll("button")).find(
    (b) => b.textContent?.trim() === "保存",
  ) as HTMLButtonElement;
  fireEvent.click(saveBtn);

  await waitFor(() => {
    expect(client.calls.patchBody).toBeTruthy();
    expect(client.calls.patchBody.plugins).toEqual(["beta"]);
  });
});

test("a configured agent reflects its saved allowlist", async () => {
  const client = makeClient(["beta"]); // only beta enabled for this agent
  const { getByTestId } = renderEditor(client);
  const content = getByTestId("content");
  openPluginsTab(content);

  await waitFor(() => expect(content.textContent).toContain("Alpha"));
  const toggles = Array.from(content.querySelectorAll(".tog"));
  expect(toggles[0].classList.contains("is-on")).toBe(false); // Alpha off
  expect(toggles[1].classList.contains("is-on")).toBe(true); // Beta on
});
