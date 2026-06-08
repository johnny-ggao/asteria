import { fireEvent, render, screen } from "@testing-library/react";
import { expect, mock, test } from "bun:test";

import { FileNode } from "../FileNode";
import type { FileNodeData } from "../types";

test("dir click toggles children visibility", () => {
  const dirNode: FileNodeData = {
    type: "dir",
    name: "src",
    open: false,
    children: [
      {
        type: "file",
        name: "index.ts",
        ext: "TS",
      },
    ],
  };

  render(<FileNode node={dirNode} depth={0} onOpen={mock(() => {})} />);

  expect(screen.queryByText("index.ts")).toBeNull();

  fireEvent.click(screen.getByText("src"));
  expect(screen.getByText("index.ts")).toBeTruthy();

  fireEvent.click(screen.getByText("src"));
  expect(screen.queryByText("index.ts")).toBeNull();
});

test("dir click does not call onOpen", () => {
  const onOpen = mock((_node: FileNodeData) => {});
  const dirNode: FileNodeData = {
    type: "dir",
    name: "src",
    open: false,
    children: [
      {
        type: "file",
        name: "index.ts",
        ext: "TS",
      },
    ],
  };

  render(<FileNode node={dirNode} depth={0} onOpen={onOpen} />);

  fireEvent.click(screen.getByText("src"));
  expect(onOpen).toHaveBeenCalledTimes(0);
});

test("file click calls onOpen with node", () => {
  const fileNode: FileNodeData = {
    type: "file",
    name: "index.ts",
    ext: "TS",
    meta: "1.2 KB",
  };
  const onOpen = mock((_node: FileNodeData) => {});

  render(<FileNode node={fileNode} depth={0} onOpen={onOpen} />);

  fireEvent.click(screen.getByText("index.ts"));
  expect(onOpen).toHaveBeenCalledTimes(1);
  expect(onOpen).toHaveBeenCalledWith(fileNode);
});

test("nested children render at increasing depth", () => {
  const tree: FileNodeData = {
    type: "dir",
    name: "root",
    open: true,
    children: [
      {
        type: "dir",
        name: "nested",
        open: true,
        children: [
          {
            type: "file",
            name: "deep.ts",
            ext: "TS",
          },
        ],
      },
    ],
  };

  render(<FileNode node={tree} depth={0} onOpen={mock(() => {})} />);

  const deepRow = screen.getByText("deep.ts").closest(".fe-row");
  expect(deepRow).toBeTruthy();
  expect((deepRow as HTMLElement).style.paddingLeft).toBe("32px");
});

test("dir without children does not toggle", () => {
  const onOpen = mock((_node: FileNodeData) => {});
  const dirNode: FileNodeData = {
    type: "dir",
    name: "empty",
    count: 42,
  };

  render(<FileNode node={dirNode} depth={0} onOpen={onOpen} />);

  fireEvent.click(screen.getByText("empty"));
  expect(onOpen).toHaveBeenCalledTimes(0);
});
