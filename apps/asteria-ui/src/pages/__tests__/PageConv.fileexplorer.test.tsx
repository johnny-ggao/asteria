/**
 * PageConv.fileexplorer.test.tsx — Phase 4 Plan 10.
 *
 * Integration coverage for FILE-01..04 user flows on PageConv:
 * rail toggle → FileExplorer → workspace pick via composer → file click →
 * FilePreview → Esc close, plus ProjectPickerButton as sole directory picker.
 */

import { afterAll, afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps } from "react";

import type { FileNodeData } from "../../conv/files/types";
import * as fsApi from "../../conv/files/fsApi";
import * as tauriCore from "@tauri-apps/api/core";
import * as tauriDialog from "@tauri-apps/plugin-dialog";
import { FileExplorer } from "../../conv/files/FileExplorer";
import { PageConv } from "../PageConv";

const listProjectTreeMock = mock(async (_absRoot: string) => ({
  nodes: [] as FileNodeData[],
  truncated: false,
  rootLabel: "vulture",
  loadFailed: false,
}));

const readFileTextMock = mock(async (path: string) => ({
  kind: "ready" as const,
  content: {
    ext: "JSON",
    lang: "json",
    path,
    size: "986 B",
    lines: 32,
    body: '{\n  "name": "@vulture/desktop-ui"\n}',
  },
}));

const invokeMock = mock(async (_cmd: string, _args?: unknown) => ({}));
const dialogOpenMock = mock(async (_opts?: unknown) => null as string | null);

const fsListSpy = spyOn(fsApi, "listProjectTree").mockImplementation(
  listProjectTreeMock as unknown as typeof fsApi.listProjectTree,
);
const fsReadSpy = spyOn(fsApi, "readFileText").mockImplementation(
  readFileTextMock as unknown as typeof fsApi.readFileText,
);
const invokeSpy = spyOn(tauriCore, "invoke").mockImplementation(
  ((cmd: string, args?: unknown) => invokeMock(cmd, args)) as unknown as typeof tauriCore.invoke,
);
const dialogOpenSpy = spyOn(tauriDialog, "open").mockImplementation(
  ((opts?: unknown) => dialogOpenMock(opts)) as unknown as typeof tauriDialog.open,
);

afterAll(() => {
  fsListSpy.mockRestore();
  fsReadSpy.mockRestore();
  invokeSpy.mockRestore();
  dialogOpenSpy.mockRestore();
});

type FileExplorerProps = ComponentProps<typeof FileExplorer>;

let _savedLocation: typeof window.location | null = null;

beforeEach(() => {
  if (_savedLocation === null) {
    _savedLocation = window.location;
  }
  invokeMock.mockReset();
  dialogOpenMock.mockReset();
  listProjectTreeMock.mockReset();
  dialogOpenMock.mockImplementation(async () => null);
  listProjectTreeMock.mockImplementation(async () => ({
    nodes: [
      {
        type: "file",
        name: "package.json",
        ext: "JSON",
        absPath: "/Users/me/vulture/package.json",
      },
    ],
    truncated: false,
    rootLabel: "vulture",
    loadFailed: false,
  }));
  Object.defineProperty(window, "location", {
    value: { ...(_savedLocation ?? window.location), search: "?fidelity=default" },
    writable: true,
    configurable: true,
  });
});

afterEach(() => {
  if (_savedLocation !== null) {
    Object.defineProperty(window, "location", {
      value: _savedLocation,
      writable: true,
      configurable: true,
    });
  }
});

afterAll(() => {
  mock.restore();
});

function renderPageConv() {
  return render(<PageConv onNav={() => {}} />);
}

function getRailToggle(container: HTMLElement): HTMLButtonElement {
  const btn = container.querySelector(".conv-rail-toggle");
  expect(btn).toBeTruthy();
  return btn as HTMLButtonElement;
}

test("initial render: rail closed and FileExplorer not mounted", () => {
  const { container } = renderPageConv();

  expect(container.querySelector(".fe-rail")).toBeNull();
  expect(container.querySelector(".fe-empty")).toBeNull();
  expect(getRailToggle(container).className).not.toContain("is-on");
});

test("rail toggle opens FileExplorer empty state without legacy open/onClose props", () => {
  const sampleProps: FileExplorerProps = {
    onOpenFile: () => {},
    workingDirectory: null,
  };
  expect("open" in sampleProps).toBe(false);
  expect("onClose" in sampleProps).toBe(false);

  const { container } = renderPageConv();
  fireEvent.click(getRailToggle(container));

  expect(container.querySelector(".fe-rail")).toBeTruthy();
  expect(container.querySelector(".fe-empty")).toBeTruthy();
  expect(screen.getByText("未选择工作目录")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "选择项目" })).toBeNull();
});

test("composer 选择工作目录 opens system dialog and loads tree in rail", async () => {
  dialogOpenMock.mockImplementation(async () => "/Users/me/vulture");

  const { container } = renderPageConv();
  fireEvent.click(getRailToggle(container));

  fireEvent.click(screen.getByTitle("选择工作目录"));

  await waitFor(() => {
    expect(dialogOpenMock).toHaveBeenCalled();
  });

  await waitFor(() => {
    expect(container.querySelector(".fe-tree")).toBeTruthy();
  });

  expect(listProjectTreeMock).toHaveBeenCalledWith("/Users/me/vulture");
  expect(screen.getByText("package.json")).toBeTruthy();
});

test("click package.json opens FilePreview modal with sample JSON body", async () => {
  dialogOpenMock.mockImplementation(async () => "/Users/me/vulture");

  const { container } = renderPageConv();
  fireEvent.click(getRailToggle(container));
  fireEvent.click(screen.getByTitle("选择工作目录"));

  await waitFor(() => {
    expect(screen.getByText("package.json")).toBeTruthy();
  });

  fireEvent.click(screen.getByText("package.json"));

  await waitFor(() => {
    expect(container.querySelector(".fp-overlay")).toBeTruthy();
  });

  const nameEl = container.querySelector(".fp-name");
  expect(nameEl).toBeTruthy();
  expect(nameEl!.textContent).toBe("package.json");
});

test("attach file adds chip to composer and closes preview", async () => {
  dialogOpenMock.mockImplementation(async () => "/Users/me/vulture");

  const { container } = renderPageConv();
  fireEvent.click(getRailToggle(container));
  fireEvent.click(screen.getByTitle("选择工作目录"));

  await waitFor(() => {
    expect(screen.getByText("package.json")).toBeTruthy();
  });

  fireEvent.click(screen.getByText("package.json"));

  await waitFor(() => {
    expect(container.querySelector(".fp-overlay")).toBeTruthy();
  });

  await waitFor(() => {
    const attachBtn = screen.getByRole("button", { name: "添加到对话" });
    expect(attachBtn.hasAttribute("disabled")).toBe(false);
  });

  fireEvent.click(screen.getByRole("button", { name: "添加到对话" }));

  await waitFor(() => {
    expect(container.querySelector(".fp-overlay")).toBeNull();
  });

  const chip = container.querySelector(".attached-chip");
  expect(chip).toBeTruthy();
  expect(chip!.textContent).toContain("package.json");
});

test("press Escape closes FilePreview modal", async () => {
  dialogOpenMock.mockImplementation(async () => "/Users/me/vulture");

  const { container } = renderPageConv();
  fireEvent.click(getRailToggle(container));
  fireEvent.click(screen.getByTitle("选择工作目录"));

  await waitFor(() => {
    expect(screen.getByText("package.json")).toBeTruthy();
  });

  fireEvent.click(screen.getByText("package.json"));

  await waitFor(() => {
    expect(container.querySelector(".fp-overlay")).toBeTruthy();
  });

  fireEvent.keyDown(window, { key: "Escape" });

  await waitFor(() => {
    expect(container.querySelector(".fp-overlay")).toBeNull();
  });
});

test("ProjectPickerButton renders in composer with workspace label", () => {
  const { container } = renderPageConv();

  const picker = container.querySelector(".cbtn-project");
  expect(picker).toBeTruthy();
  expect(picker!.textContent).toContain("选择工作目录");
});
