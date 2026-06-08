/**
 * AtFilePicker.test.tsx — Phase 05 Plan 05 (COMP-07).
 *
 * Covers open/close states, null workingDirectory, loading, filter,
 * keyboard highlight, select, and Escape close.
 */

import { afterAll, beforeEach, describe, expect, it, mock, spyOn } from "bun:test";
import { useRef } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import type { FileNodeData } from "../../files/types";

import { AtFilePicker } from "../AtFilePicker";
import * as FileExplorerModule from "../../files/FileExplorer";

const useFileTreeMock = mock(
  (_workingDirectory: string | null, _demoFixture: boolean) => ({
    label: "",
    meta: "",
    nodes: [] as FileNodeData[],
    truncated: false,
    loadState: "idle" as const,
  }),
);

const useFileTreeSpy = spyOn(FileExplorerModule, "useFileTree").mockImplementation(
  useFileTreeMock as unknown as typeof FileExplorerModule.useFileTree,
);

afterAll(() => {
  useFileTreeSpy.mockRestore();
});

const SAMPLE_NODES: FileNodeData[] = [
  {
    type: "file",
    name: "App.tsx",
    ext: "TSX",
    meta: "src/",
    absPath: "/proj/src/App.tsx",
  },
  {
    type: "file",
    name: "main.ts",
    ext: "TS",
    meta: "src/",
    absPath: "/proj/src/main.ts",
  },
  {
    type: "dir",
    name: "lib",
    children: [
      {
        type: "file",
        name: "utils.ts",
        ext: "TS",
        absPath: "/proj/lib/utils.ts",
      },
    ],
  },
];

const defaultProps = {
  open: true,
  workingDirectory: "/proj",
  query: "",
  anchor: { x: 100, y: 200 },
  onAttachFile: mock(() => {}),
  onClose: mock(() => {}),
};

beforeEach(() => {
  useFileTreeMock.mockReset();
  useFileTreeMock.mockImplementation(() => ({
    label: "proj",
    meta: "",
    nodes: SAMPLE_NODES,
    truncated: false,
    loadState: "ready",
  }));
  defaultProps.onAttachFile.mockReset();
  defaultProps.onClose.mockReset();
});

describe("AtFilePicker", () => {
  it("returns null when open=false", () => {
    render(<AtFilePicker {...defaultProps} open={false} />);
    expect(screen.queryByRole("listbox", { name: "工作目录文件" })).toBeNull();
  });

  it("shows disabled item when workingDirectory is null", () => {
    render(<AtFilePicker {...defaultProps} workingDirectory={null} />);
    expect(screen.getByText("需先选择项目")).toBeTruthy();
    expect(screen.getByText(/工作目录/)).toBeTruthy();
  });

  it("shows loading state when tree loadState is loading", () => {
    useFileTreeMock.mockImplementation(() => ({
      label: "proj",
      meta: "",
      nodes: [],
      truncated: false,
      loadState: "loading",
    }));
    render(<AtFilePicker {...defaultProps} />);
    expect(screen.getByText("读取中…")).toBeTruthy();
  });

  it("renders file rows and ArrowDown changes highlight", () => {
    render(<AtFilePicker {...defaultProps} />);
    expect(screen.getByText("工作目录文件")).toBeTruthy();
    expect(screen.getByText("App.tsx")).toBeTruthy();
    expect(screen.getByText("main.ts")).toBeTruthy();
    expect(screen.getByText("utils.ts")).toBeTruthy();

    const options = screen.getAllByRole("option");
    expect(options[0]?.className).toContain("is-highlighted");

    fireEvent.keyDown(window, { key: "ArrowDown" });
    expect(options[1]?.className).toContain("is-highlighted");
    expect(options[0]?.className).not.toContain("is-highlighted");
  });

  it("shows empty filter state with query echo", () => {
    render(<AtFilePicker {...defaultProps} query="nomatch" />);
    expect(screen.getByText("无匹配文件")).toBeTruthy();
    expect(screen.getByText(/筛选词:"nomatch"/)).toBeTruthy();
  });

  it("clicking a file row calls onAttachFile and onClose once", () => {
    render(<AtFilePicker {...defaultProps} />);
    fireEvent.click(screen.getByRole("option", { name: /main\.ts/ }));
    expect(defaultProps.onAttachFile).toHaveBeenCalledTimes(1);
    expect(defaultProps.onAttachFile.mock.calls[0]?.[0]?.name).toBe("main.ts");
    expect(defaultProps.onClose).toHaveBeenCalledTimes(1);
  });

  it("Escape keydown calls onClose once", () => {
    render(<AtFilePicker {...defaultProps} />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(defaultProps.onClose).toHaveBeenCalledTimes(1);
    expect(defaultProps.onAttachFile).not.toHaveBeenCalled();
  });

  it("Plan 05-11: popover uses position:fixed (not absolute)", () => {
    render(<AtFilePicker {...defaultProps} />);
    const popover = screen.getByRole("listbox", { name: "工作目录文件" });
    expect(popover.style.position).toBe("fixed");
  });

  it("Plan 05-11: popover is bottom-anchored (top: auto, bottom set from anchor.y)", () => {
    // Force a known viewport height so bottom math is predictable
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
    render(<AtFilePicker {...defaultProps} anchor={{ x: 100, y: 200 }} />);
    const popover = screen.getByRole("listbox", { name: "工作目录文件" });
    // bottom = innerHeight - y + 4 = 800 - 200 + 4 = 604
    expect(popover.style.bottom).toBe("604px");
    expect(popover.style.left).toBe("100px");
    // top should NOT be set (we anchor by bottom)
    expect(popover.style.top).toBe("");
  });

  it("Plan 05-11: outside-click on textarea (via textareaRef) does NOT close popover", () => {
    // Wrap component so we can supply a real textareaRef pointing to a real textarea
    function Harness() {
      const ref = useRef<HTMLTextAreaElement>(null);
      return (
        <>
          <textarea ref={ref} data-testid="ta" />
          <AtFilePicker {...defaultProps} textareaRef={ref} />
        </>
      );
    }
    render(<Harness />);
    const ta = screen.getByTestId("ta");
    fireEvent.mouseDown(ta);
    expect(defaultProps.onClose).not.toHaveBeenCalled();
  });

  it("Plan 05-11: outside-click on an unrelated element DOES close popover", () => {
    function Harness() {
      const ref = useRef<HTMLTextAreaElement>(null);
      return (
        <>
          <textarea ref={ref} data-testid="ta" />
          <button data-testid="other">other</button>
          <AtFilePicker {...defaultProps} textareaRef={ref} />
        </>
      );
    }
    render(<Harness />);
    const other = screen.getByTestId("other");
    fireEvent.mouseDown(other);
    expect(defaultProps.onClose).toHaveBeenCalledTimes(1);
  });
});
