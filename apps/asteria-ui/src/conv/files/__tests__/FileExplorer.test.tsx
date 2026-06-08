import { afterAll, afterEach, beforeEach, expect, mock, test } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import type { FileNodeData } from "../types";

const listProjectTreeMock = mock(async (_absRoot: string) => ({
  nodes: [] as FileNodeData[],
  truncated: false,
  rootLabel: "",
  loadFailed: false,
}));

mock.module("../fsApi", () => ({
  listProjectTree: listProjectTreeMock,
  readFileText: mock(async () => ({
    kind: "unsupported" as const,
    reason: "read-failed" as const,
    path: "",
    ext: "",
  })),
}));

import { FileExplorer } from "../FileExplorer";

beforeEach(() => {
  listProjectTreeMock.mockReset();
  listProjectTreeMock.mockImplementation(async () => ({
    nodes: [],
    truncated: false,
    rootLabel: "",
    loadFailed: false,
  }));
});

afterEach(() => {
  listProjectTreeMock.mockReset();
});

test("workingDirectory=null renders empty state without sidebar pick button", () => {
  render(
    <FileExplorer
      onOpenFile={mock(() => {})}
      workingDirectory={null}
    />,
  );

  expect(document.querySelector(".fe-empty")).toBeTruthy();
  expect(screen.getByText("未选择工作目录")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "选择项目" })).toBeNull();
  expect(screen.queryByRole("button", { name: "选择工作目录" })).toBeNull();
});

test("demoFixture renders vulture-app tree with apps directory visible", () => {
  render(
    <FileExplorer
      onOpenFile={mock(() => {})}
      workingDirectory={null}
      demoFixture
    />,
  );

  expect(document.querySelector(".fe-tree")).toBeTruthy();
  expect(screen.getByText("vulture-app")).toBeTruthy();
  expect(screen.getByText("apps")).toBeTruthy();
});

test("real fs mode loads listProjectTree nodes after effect", async () => {
  listProjectTreeMock.mockImplementation(async () => ({
    nodes: [
      {
        type: "dir",
        name: "src",
        absPath: "/abs/src",
        children: [],
      },
    ],
    truncated: false,
    rootLabel: "my-project",
    loadFailed: false,
  }));

  render(
    <FileExplorer
      onOpenFile={mock(() => {})}
      workingDirectory="/abs/project"
    />,
  );

  expect(await screen.findByText("src")).toBeTruthy();
  expect(listProjectTreeMock).toHaveBeenCalledWith("/abs/project");
});

test("empty listProjectTree result shows empty directory state", async () => {
  listProjectTreeMock.mockImplementation(async () => ({
    nodes: [],
    truncated: false,
    rootLabel: "my-folder",
    loadFailed: false,
  }));

  render(
    <FileExplorer
      onOpenFile={mock(() => {})}
      workingDirectory="/abs/project"
    />,
  );

  await waitFor(() => {
    expect(screen.getByText("此目录为空或没有可显示的文件")).toBeTruthy();
  });

  expect(screen.queryByText("apps")).toBeNull();
  expect(screen.queryByText("vulture-app")).toBeNull();

  const footMeta = document.querySelector(".fe-foot-meta");
  expect(footMeta?.textContent).toContain("空目录");
});

test("listProjectTree failure shows error state without demo tree", async () => {
  listProjectTreeMock.mockImplementation(async () => ({
    nodes: [],
    truncated: false,
    rootLabel: "",
    loadFailed: true,
  }));

  render(
    <FileExplorer
      onOpenFile={mock(() => {})}
      workingDirectory="/abs/project"
    />,
  );

  await waitFor(() => {
    expect(screen.getByText("无法读取目录")).toBeTruthy();
  });

  expect(screen.queryByText("apps")).toBeNull();
  expect(screen.queryByText("vulture-app")).toBeNull();
});

test("filter input hides non-matching rows", async () => {
  render(
    <FileExplorer
      onOpenFile={mock(() => {})}
      workingDirectory={null}
      demoFixture
    />,
  );

  const input = screen.getByPlaceholderText("搜索文件 / 路径");
  fireEvent.change(input, { target: { value: "package" } });

  await waitFor(() => {
    expect(screen.getByText("package.json")).toBeTruthy();
  });

  expect(screen.queryByText("CLAUDE.md")).toBeNull();
  expect(screen.getByText("apps")).toBeTruthy();
});

test("header project label is read-only (no clear action)", () => {
  render(
    <FileExplorer
      onOpenFile={mock(() => {})}
      workingDirectory={null}
      demoFixture
    />,
  );

  const projectEl = document.querySelector(".fe-project");
  expect(projectEl).toBeTruthy();
  expect(projectEl?.tagName).toBe("DIV");
});

test("file row single-click calls onOpenFile with node", () => {
  const onOpenFile = mock((_node: FileNodeData) => {});

  render(
    <FileExplorer
      onOpenFile={onOpenFile}
      workingDirectory={null}
      demoFixture
    />,
  );

  fireEvent.click(screen.getByText("use-hover-scroll.ts"));
  expect(onOpenFile).toHaveBeenCalledTimes(1);
  expect(onOpenFile).toHaveBeenCalledWith(
    expect.objectContaining({
      type: "file",
      name: "use-hover-scroll.ts",
    }),
  );
});

afterAll(() => {
  mock.restore();
});
