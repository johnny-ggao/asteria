/**
 * PagePlugins tests — plugins tab wired to /v1/plugins (ADR-0015).
 *
 * Covers: tab structure, live list (no demo data), empty state, enable/disable
 * toggle, failed-plugin error card, and the read-only detail modal (concrete
 * contributions). Data tests wrap PagePlugins in a RuntimeContext provider (so
 * useApiClient is non-null); tab-structure / skills-tab tests render bare
 * (apiClient null → PluginsTab shows the loading box, PageSkills → SKILL_DATA).
 */

import { render, fireEvent, waitFor } from "@testing-library/react";
import { beforeEach, expect, mock, test } from "bun:test";
import type { Plugin, PluginDetail } from "@vulture/protocol/src/v1/plugin";
import { RuntimeContext, type RuntimeContextValue } from "../../runtime/runtimeContext";

// ─── mutable mock fixtures ──────────────────────────────────────────────────────

let listItems: Plugin[] = [];
let detailResult: PluginDetail | null = null;

function byId(id: string): Plugin {
  const found = listItems.find((p) => p.id === id);
  if (!found) {throw new Error(`no plugin ${id}`);}
  return found;
}

const listMock = mock(async (_client: unknown) => ({ items: listItems }));
const detailMock = mock(async (_client: unknown, _id: string) => detailResult);
const enableMock = mock(async (_client: unknown, id: string) => ({
  ...byId(id),
  enabled: true,
}));
const disableMock = mock(async (_client: unknown, id: string) => ({
  ...byId(id),
  enabled: false,
}));
const uploadMock = mock(async (_client: unknown, _file: File) => pluginDetail());
const uninstallMock = mock(async (_client: unknown, _id: string) => undefined);

function resetMocks(): void {
  listItems = [];
  detailResult = null;
  listMock.mockReset();
  listMock.mockImplementation(async () => ({ items: listItems }));
  detailMock.mockReset();
  detailMock.mockImplementation(async () => detailResult);
  enableMock.mockReset();
  enableMock.mockImplementation(async (_client, id) => ({ ...byId(id), enabled: true }));
  disableMock.mockReset();
  disableMock.mockImplementation(async (_client, id) => ({ ...byId(id), enabled: false }));
  uploadMock.mockReset();
  uploadMock.mockImplementation(async () => pluginDetail());
  uninstallMock.mockReset();
  uninstallMock.mockImplementation(async () => undefined);
}

mock.module("../../api/plugins", () => ({
  pluginsApi: {
    list: (client: unknown) => listMock(client),
    detail: (client: unknown, id: string) => detailMock(client, id),
    enable: (client: unknown, id: string) => enableMock(client, id),
    disable: (client: unknown, id: string) => disableMock(client, id),
    upload: (client: unknown, file: File) => uploadMock(client, file),
    uninstall: (client: unknown, id: string) => uninstallMock(client, id),
  },
}));

const { PagePlugins } = await import("../PagePlugins");

// ─── helpers ────────────────────────────────────────────────────────────────────

const stubClient = {} as RuntimeContextValue["apiClient"];

function makeRuntime(overrides: Partial<RuntimeContextValue> = {}): RuntimeContextValue {
  return {
    apiClient: stubClient,
    profile: { id: "test-profile", name: "Test Profile", activeAgentId: "rc" },
    agents: [],
    bootstrapped: true,
    bootstrapLoading: false,
    error: null,
    refreshBootstrap: async () => true,
    ...overrides,
  };
}

function plugin(over: Partial<Plugin> = {}): Plugin {
  return {
    id: "demo",
    name: "Demo Plugin",
    version: "1.0.0",
    description: "a demo plugin",
    author: "",
    icon: null,
    category: "",
    tags: [],
    source: "user",
    enabled: true,
    error: null,
    contributions: { skills: false, mcp: false, prompt: false },
    ...over,
  };
}

function pluginDetail(over: Partial<PluginDetail> = {}): PluginDetail {
  return {
    ...plugin(over as Partial<Plugin>),
    permissions: { promptInjection: false, network: false, filesystem: false },
    contributionDetail: { skills: [], mcpServers: [], agents: [], prompt: false },
    ...over,
  };
}

function renderLive(initialTab: "skills" | "plugins" = "plugins") {
  return render(
    <RuntimeContext.Provider value={makeRuntime()}>
      <PagePlugins onNav={() => {}} initialTab={initialTab} />
    </RuntimeContext.Provider>,
  );
}

function renderBare(initialTab: "skills" | "plugins" = "plugins") {
  return render(<PagePlugins onNav={() => {}} initialTab={initialTab} />);
}

beforeEach(() => {
  resetMocks();
});

// ─── tab structure (bare render) ─────────────────────────────────────────────────

test("plugins page has skills and plugins tabs", () => {
  const { container } = renderBare();
  const tabs = Array.from(
    container.querySelectorAll(".plugins-page-tabs .conn-tab"),
  ).map((t) => t.textContent?.trim());
  expect(tabs).toEqual(["技能", "插件"]);
});

test("plugins page tabs are the first block (header removed)", () => {
  const { container } = renderBare();
  const page = container.querySelector(".plugins-page");
  expect(page?.firstElementChild?.classList.contains("plugins-page-tabs")).toBe(true);
});

test("skills tab embeds skills list without standalone header", () => {
  const { container } = renderBare("skills");
  expect(container.querySelector(".plugins-page-header")).toBeNull();
  expect(container.querySelector(".skills-page-embedded")).toBeTruthy();
  expect(container.querySelector(".skill-list")).toBeTruthy();
});

test("clicking skills tab shows skill rows", () => {
  const { container } = renderBare("plugins");
  const skillsTab = Array.from(
    container.querySelectorAll(".plugins-page-tabs .conn-tab"),
  ).find((t) => t.textContent?.includes("技能"));
  fireEvent.click(skillsTab!);
  expect(container.querySelector(".skill-list")).toBeTruthy();
  expect(container.querySelector(".plugins-grid")).toBeNull();
});

// ─── live plugins data (provider + mocked api) ───────────────────────────────────

test("plugins tab lists live plugins with contribution badges, no demo data", async () => {
  listItems = [
    plugin({
      id: "a",
      name: "Alpha",
      contributions: { skills: true, mcp: true, prompt: false },
    }),
  ];
  const { container } = renderLive();
  await waitFor(() => {
    expect(container.querySelector(".plugins-grid")).toBeTruthy();
  });
  expect(container.textContent).toContain("Alpha");
  expect(container.querySelectorAll(".plugin-card-foot .plugin-contrib").length).toBe(2);
  expect(container.textContent).not.toContain("Mermaid 渲染");
});

test("empty list shows the empty-state guide, not demo cards", async () => {
  listItems = [];
  const { container } = renderLive();
  await waitFor(() => {
    expect(container.querySelector(".plugins-empty")).toBeTruthy();
  });
  expect(container.textContent).toContain("暂无插件");
  expect(container.querySelector(".plugins-grid")).toBeNull();
});

test("toggling an enabled plugin calls disable and flips the chip", async () => {
  listItems = [plugin({ id: "a", name: "Alpha", enabled: true })];
  const { container } = renderLive();
  await waitFor(() => {
    expect(container.querySelector(".plugin-toggle")).toBeTruthy();
  });
  const toggle = container.querySelector(".plugin-toggle") as HTMLButtonElement;
  expect(toggle.textContent).toContain("已启用");

  fireEvent.click(toggle);

  await waitFor(() => {
    expect(disableMock).toHaveBeenCalled();
  });
  await waitFor(() => {
    expect(container.querySelector(".plugin-toggle")?.textContent).toContain("未启用");
  });
});

test("a failed plugin surfaces its error and disables the toggle", async () => {
  listItems = [
    plugin({ id: "bad", name: "bad", error: "manifest invalid", enabled: false }),
  ];
  const { container } = renderLive();
  await waitFor(() => {
    expect(container.querySelector(".plugin-card-error")).toBeTruthy();
  });
  expect(container.textContent).toContain("manifest invalid");
  expect((container.querySelector(".plugin-toggle") as HTMLButtonElement).disabled).toBe(
    true,
  );
});

// ─── detail modal ────────────────────────────────────────────────────────────────

test("clicking a card opens the detail modal with concrete contributions", async () => {
  listItems = [plugin({ id: "a", name: "Alpha" })];
  detailResult = pluginDetail({
    id: "a",
    name: "Alpha",
    contributionDetail: {
      skills: ["hello"],
      mcpServers: ["echo"],
      agents: ["assistant"],
      prompt: true,
    },
  });
  const { container } = renderLive();
  await waitFor(() => {
    expect(container.querySelector(".plugin-card")).toBeTruthy();
  });

  fireEvent.click(container.querySelector(".plugin-card") as HTMLElement);

  await waitFor(() => {
    expect(container.querySelector(".amod-plugin")).toBeTruthy();
  });
  expect(detailMock).toHaveBeenCalled();
  const modal = container.querySelector(".amod-plugin") as HTMLElement;
  expect(modal.textContent).toContain("hello");
  expect(modal.textContent).toContain("echo");
  expect(modal.textContent).toContain("assistant"); // agent contribution surfaces
  expect(modal.textContent).toContain("prompt.md");
});

test("clicking the toggle does not open the detail modal", async () => {
  listItems = [plugin({ id: "a", name: "Alpha", enabled: true })];
  const { container } = renderLive();
  await waitFor(() => {
    expect(container.querySelector(".plugin-toggle")).toBeTruthy();
  });

  fireEvent.click(container.querySelector(".plugin-toggle") as HTMLButtonElement);

  await waitFor(() => {
    expect(disableMock).toHaveBeenCalled();
  });
  expect(detailMock).not.toHaveBeenCalled();
  expect(container.querySelector(".amod-plugin")).toBeNull();
});

// ─── install / uninstall ─────────────────────────────────────────────────────────

test("the install button is always available, even with an empty list", async () => {
  listItems = [];
  const { container } = renderLive();
  await waitFor(() => {
    expect(container.querySelector(".plugins-toolbar")).toBeTruthy();
  });
  const labels = Array.from(
    container.querySelectorAll(".plugins-toolbar button"),
  ).map((b) => b.textContent?.trim());
  expect(labels).toContain("安装插件");
});

test("selecting a zip uploads it and refreshes the list", async () => {
  listItems = [];
  uploadMock.mockImplementation(async () => {
    listItems = [plugin({ id: "new", name: "Newbie" })];
    return pluginDetail({ id: "new", name: "Newbie" });
  });
  const { container } = renderLive();
  await waitFor(() => {
    expect(container.querySelector(".plugins-toolbar")).toBeTruthy();
  });

  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File(["zip-bytes"], "newbie.zip", { type: "application/zip" });
  fireEvent.change(input, { target: { files: [file] } });

  await waitFor(() => {
    expect(uploadMock).toHaveBeenCalled();
  });
  await waitFor(() => {
    expect(container.textContent).toContain("Newbie");
  });
});

test("upload failure surfaces an action-error banner without wiping the list", async () => {
  listItems = [plugin({ id: "a", name: "Alpha" })];
  uploadMock.mockImplementation(async () => {
    throw new Error("zip exceeds 10MB upload limit");
  });
  const { container } = renderLive();
  await waitFor(() => {
    expect(container.querySelector(".plugin-card")).toBeTruthy();
  });

  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, {
    target: { files: [new File(["x"], "big.zip", { type: "application/zip" })] },
  });

  await waitFor(() => {
    expect(container.querySelector(".plugins-action-error")?.textContent).toContain(
      "zip exceeds 10MB upload limit",
    );
  });
  expect(container.querySelector(".plugin-card")).toBeTruthy();
});

test("uninstall from the detail modal confirms, calls the API, then closes", async () => {
  listItems = [plugin({ id: "a", name: "Alpha", source: "user" })];
  detailResult = pluginDetail({ id: "a", name: "Alpha", source: "user" });
  uninstallMock.mockImplementation(async () => {
    listItems = [];
    return undefined;
  });
  const { container } = renderLive();
  await waitFor(() => {
    expect(container.querySelector(".plugin-card")).toBeTruthy();
  });
  fireEvent.click(container.querySelector(".plugin-card") as HTMLElement);
  await waitFor(() => {
    expect(container.querySelector(".amod-plugin")).toBeTruthy();
  });

  // First click reveals the inline confirm; the second confirms.
  fireEvent.click(container.querySelector(".plugin-uninstall-btn") as HTMLButtonElement);
  const confirmBtn = await waitFor(() => {
    const b = Array.from(
      container.querySelectorAll(".pdraw-foot-confirm button"),
    ).find((x) => x.textContent?.includes("确认卸载"));
    if (!b) {throw new Error("no confirm button");}
    return b as HTMLButtonElement;
  });
  fireEvent.click(confirmBtn);

  await waitFor(() => {
    expect(uninstallMock).toHaveBeenCalled();
  });
  expect(uninstallMock.mock.calls[0]?.[1]).toBe("a");
  await waitFor(() => {
    expect(container.querySelector(".amod-plugin")).toBeNull();
  });
});

test("bundled plugins have no uninstall affordance", async () => {
  listItems = [plugin({ id: "b", name: "Bundled", source: "bundled" })];
  detailResult = pluginDetail({ id: "b", name: "Bundled", source: "bundled" });
  const { container } = renderLive();
  await waitFor(() => {
    expect(container.querySelector(".plugin-card")).toBeTruthy();
  });
  fireEvent.click(container.querySelector(".plugin-card") as HTMLElement);
  await waitFor(() => {
    expect(container.querySelector(".amod-plugin")).toBeTruthy();
  });
  expect(container.querySelector(".plugin-uninstall-btn")).toBeNull();
});
