import { afterEach, beforeEach, expect, mock, test } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import type { FileContent, FileNodeData, FilePreviewState } from "../types";

const readFileTextMock = mock(async (_absPath: string): Promise<FilePreviewState> => ({
  kind: "ready",
  content: {
    ext: "TS",
    lang: "typescript",
    path: "/abs/test.ts",
    size: "1.0 KB",
    lines: 10,
    body: "const hello = 1;",
  },
}));

mock.module("../fsApi", () => ({
  readFileText: readFileTextMock,
  listProjectTree: mock(async () => ({ nodes: [], truncated: false, rootLabel: "" })),
}));

import { FilePreview, DEMO_PREVIEW_SAMPLES } from "../FilePreview";

const writeTextMock = mock(async (_text: string) => {});

beforeEach(() => {
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: writeTextMock },
    configurable: true,
    writable: true,
  });
  readFileTextMock.mockReset();
  writeTextMock.mockReset();
  readFileTextMock.mockImplementation(async () => ({
    kind: "ready",
    content: {
      ext: "TS",
      lang: "typescript",
      path: "/abs/test.ts",
      size: "1.0 KB",
      lines: 10,
      body: "const hello = 1;",
    },
  }));
});

afterEach(() => {
  readFileTextMock.mockReset();
  writeTextMock.mockReset();
});

test("returns null when file is null", () => {
  const { container } = render(
    <FilePreview file={null} onClose={mock(() => {})} />,
  );

  expect(container.firstChild).toBeNull();
});

test("demo mode without absPath renders sample content without readFileText", () => {
  const file: FileNodeData = {
    type: "file",
    name: "use-hover-scroll.ts",
    ext: "TS",
  };

  render(<FilePreview file={file} onClose={mock(() => {})} />);

  expect(readFileTextMock).toHaveBeenCalledTimes(0);
  expect(screen.getByText("use-hover-scroll.ts")).toBeTruthy();
  expect(screen.getByText(/512 B/)).toBeTruthy();
  expect(
    screen.getByText(DEMO_PREVIEW_SAMPLES["use-hover-scroll.ts"].body.slice(0, 20), {
      exact: false,
    }),
  ).toBeTruthy();
});

test("demo mode unknown file uses buildFallbackPreview", () => {
  const file: FileNodeData = {
    type: "file",
    name: "unknown.xyz",
    ext: "XYZ",
  };

  render(<FilePreview file={file} onClose={mock(() => {})} />);

  expect(readFileTextMock).toHaveBeenCalledTimes(0);
  expect(screen.getByText(/未生成预览/)).toBeTruthy();
});

test("absPath mode shows loading then content after readFileText resolves", async () => {
  const file: FileNodeData = {
    type: "file",
    name: "test.ts",
    ext: "TS",
    absPath: "/abs/test.ts",
  };

  render(<FilePreview file={file} onClose={mock(() => {})} />);

  expect(screen.getByText("加载中…")).toBeTruthy();
  expect(readFileTextMock).toHaveBeenCalledTimes(1);
  expect(readFileTextMock).toHaveBeenCalledWith("/abs/test.ts");

  await waitFor(() => {
    expect(screen.getByText("const hello = 1;")).toBeTruthy();
  });
});

test("unsupported too-large renders empty state and disables copy and attach", async () => {
  readFileTextMock.mockImplementation(async () => ({
    kind: "unsupported",
    reason: "too-large",
    path: "/abs/big.bin",
    ext: "BIN",
  }));

  const file: FileNodeData = {
    type: "file",
    name: "big.bin",
    ext: "BIN",
    absPath: "/abs/big.bin",
  };

  render(<FilePreview file={file} onClose={mock(() => {})} />);

  await waitFor(() => {
    expect(screen.getByText(/大文件/)).toBeTruthy();
  });

  const copyBtn = screen.getByRole("button", { name: "复制" });
  const attachBtn = screen.getByRole("button", { name: "添加到对话" });
  expect(copyBtn.hasAttribute("disabled")).toBe(true);
  expect(attachBtn.hasAttribute("disabled")).toBe(true);
});

test("unsupported binary renders empty hint", async () => {
  readFileTextMock.mockImplementation(async () => ({
    kind: "unsupported",
    reason: "binary",
    path: "/abs/image.png",
    ext: "PNG",
  }));

  render(
    <FilePreview
      file={{
        type: "file",
        name: "image.png",
        ext: "PNG",
        absPath: "/abs/image.png",
      }}
      onClose={mock(() => {})}
    />,
  );

  await waitFor(() => {
    expect(screen.getByText(/二进制/)).toBeTruthy();
  });
});

test("unsupported read-failed renders empty hint", async () => {
  readFileTextMock.mockImplementation(async () => ({
    kind: "unsupported",
    reason: "read-failed",
    path: "/abs/missing.txt",
    ext: "TXT",
  }));

  render(
    <FilePreview
      file={{
        type: "file",
        name: "missing.txt",
        ext: "TXT",
        absPath: "/abs/missing.txt",
      }}
      onClose={mock(() => {})}
    />,
  );

  await waitFor(() => {
    expect(screen.getByText(/读取失败/)).toBeTruthy();
  });
});

test("Escape key calls onClose once", () => {
  const onClose = mock(() => {});
  const file: FileNodeData = {
    type: "file",
    name: "use-hover-scroll.ts",
    ext: "TS",
  };

  render(<FilePreview file={file} onClose={onClose} />);

  fireEvent.keyDown(window, { key: "Escape" });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("scrim click calls onClose", () => {
  const onClose = mock(() => {});
  const file: FileNodeData = {
    type: "file",
    name: "use-hover-scroll.ts",
    ext: "TS",
  };

  render(<FilePreview file={file} onClose={onClose} />);

  fireEvent.click(screen.getByRole("button", { name: "关闭 (Esc)" }).closest(".fp-overlay")!);
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("modal inner click does not call onClose", () => {
  const onClose = mock(() => {});
  const file: FileNodeData = {
    type: "file",
    name: "use-hover-scroll.ts",
    ext: "TS",
  };

  render(<FilePreview file={file} onClose={onClose} />);

  fireEvent.click(document.querySelector(".fp-modal")!);
  expect(onClose).toHaveBeenCalledTimes(0);
});

test("close button calls onClose", () => {
  const onClose = mock(() => {});
  const file: FileNodeData = {
    type: "file",
    name: "use-hover-scroll.ts",
    ext: "TS",
  };

  render(<FilePreview file={file} onClose={onClose} />);

  fireEvent.click(screen.getByRole("button", { name: "关闭 (Esc)" }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("copy button writes body to clipboard", async () => {
  const file: FileNodeData = {
    type: "file",
    name: "use-hover-scroll.ts",
    ext: "TS",
  };

  render(<FilePreview file={file} onClose={mock(() => {})} />);

  fireEvent.click(screen.getByRole("button", { name: "复制" }));

  await waitFor(() => {
    expect(writeTextMock).toHaveBeenCalledTimes(1);
  });
  expect(writeTextMock).toHaveBeenCalledWith(
    DEMO_PREVIEW_SAMPLES["use-hover-scroll.ts"].body,
  );
});

test("attach button calls onAttach with file and content", () => {
  const onAttach = mock((_file: FileNodeData, _content: FileContent) => {});
  const file: FileNodeData = {
    type: "file",
    name: "use-hover-scroll.ts",
    ext: "TS",
  };

  render(
    <FilePreview file={file} onClose={mock(() => {})} onAttach={onAttach} />,
  );

  fireEvent.click(screen.getByRole("button", { name: "添加到对话" }));

  expect(onAttach).toHaveBeenCalledTimes(1);
  expect(onAttach).toHaveBeenCalledWith(file, DEMO_PREVIEW_SAMPLES["use-hover-scroll.ts"]);
});

test("markdown demo defaults to rendered preview with toggle to source", () => {
  const file: FileNodeData = {
    type: "file",
    name: "CLAUDE.md",
    ext: "MD",
  };

  render(<FilePreview file={file} onClose={mock(() => {})} />);

  const previewTab = screen.getByRole("tab", { name: "预览" });
  const sourceTab = screen.getByRole("tab", { name: "源码" });
  expect(previewTab.className).toContain("is-active");
  expect(document.querySelector(".fp-md")).toBeTruthy();
  expect(document.querySelector(".fp-code")).toBeNull();

  fireEvent.click(sourceTab);

  expect(sourceTab.className).toContain("is-active");
  expect(document.querySelector(".fp-code .fp-line")).toBeTruthy();

  fireEvent.click(previewTab);
  expect(previewTab.className).toContain("is-active");
  expect(document.querySelector(".fp-md")).toBeTruthy();
});

test("non-markdown files do not show preview/source toggle", () => {
  const file: FileNodeData = {
    type: "file",
    name: "use-hover-scroll.ts",
    ext: "TS",
  };

  render(<FilePreview file={file} onClose={mock(() => {})} />);

  expect(screen.queryByRole("tab", { name: "预览" })).toBeNull();
  expect(screen.queryByRole("tab", { name: "源码" })).toBeNull();
});

test("open in editor button stays enabled on unsupported preview", async () => {
  readFileTextMock.mockImplementation(async () => ({
    kind: "unsupported",
    reason: "binary",
    path: "/abs/image.png",
    ext: "PNG",
  }));

  render(
    <FilePreview
      file={{
        type: "file",
        name: "image.png",
        ext: "PNG",
        absPath: "/abs/image.png",
      }}
      onClose={mock(() => {})}
    />,
  );

  await waitFor(() => {
    expect(screen.getByText(/二进制/)).toBeTruthy();
  });

  const openBtn = screen.getByRole("button", { name: /在编辑器中打开/ });
  expect(openBtn.hasAttribute("disabled")).toBe(false);
  fireEvent.click(openBtn);
});
