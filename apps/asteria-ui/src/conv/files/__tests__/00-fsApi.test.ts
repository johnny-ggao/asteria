import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

const invokeMock = mock(async (_cmd: string, _args?: unknown) => ({}));

let listProjectTree: typeof import("../fsApi").listProjectTree;
let readFileText: typeof import("../fsApi").readFileText;

beforeAll(async () => {
  mock.restore();
  mock.module("@tauri-apps/api/core", () => ({
    invoke: invokeMock,
  }));
  const mod = await import("../fsApi");
  listProjectTree = mod.listProjectTree;
  readFileText = mod.readFileText;
});

afterEach(() => {
  invokeMock.mockReset();
});

describe("listProjectTree", () => {
  test("invokes fs_list with absRoot and maps response", async () => {
    invokeMock.mockImplementation(async (cmd: string, args?: { absRoot?: string }) => {
      expect(cmd).toBe("fs_list");
      expect(args).toEqual({ absRoot: "/abs/root" });
      return {
        nodes: [
          {
            type: "file",
            name: "foo.ts",
            ext: "TS",
            meta: "1.0 KB",
            absPath: "/abs/root/foo.ts",
          },
        ],
        truncated: true,
        rootLabel: "root",
      };
    });

    const result = await listProjectTree("/abs/root");

    expect(invokeMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      nodes: [
        {
          type: "file",
          name: "foo.ts",
          ext: "TS",
          meta: "1.0 KB",
          children: undefined,
          count: undefined,
          absPath: "/abs/root/foo.ts",
        },
      ],
      truncated: true,
      rootLabel: "root",
      loadFailed: false,
    });
  });

  test("returns loadFailed when invoke rejects", async () => {
    invokeMock.mockImplementation(async () => {
      throw new Error("invoke failed");
    });

    const result = await listProjectTree("/abs/root");

    expect(result).toEqual({
      nodes: [],
      truncated: false,
      rootLabel: "",
      loadFailed: true,
    });
  });
});

describe("readFileText", () => {
  test("maps ready response to FilePreviewState", async () => {
    invokeMock.mockImplementation(async (cmd: string, args?: { absPath?: string }) => {
      expect(cmd).toBe("fs_read_text");
      expect(args).toEqual({ absPath: "/abs/foo.ts" });
      return {
        kind: "ready",
        body: "const x = 1;",
        reason: null,
        sizeBytes: 12,
        lines: 1,
        ext: "TS",
      };
    });

    const result = await readFileText("/abs/foo.ts");

    expect(result).toEqual({
      kind: "ready",
      content: {
        ext: "TS",
        lang: "ts",
        path: "/abs/foo.ts",
        size: "12 B",
        lines: 1,
        body: "const x = 1;",
      },
    });
  });

  test("passes through unsupported too-large reason", async () => {
    invokeMock.mockImplementation(async () => ({
      kind: "unsupported",
      body: null,
      reason: "too-large",
      sizeBytes: 3_000_000,
      lines: null,
      ext: "BIN",
    }));

    const result = await readFileText("/abs/big.bin");

    expect(result).toEqual({
      kind: "unsupported",
      reason: "too-large",
      path: "/abs/big.bin",
      ext: "BIN",
    });
  });

  test("returns read-failed fallback when invoke rejects", async () => {
    invokeMock.mockImplementation(async () => {
      throw new Error("invoke failed");
    });

    const result = await readFileText("/abs/x");

    expect(result).toEqual({
      kind: "unsupported",
      reason: "read-failed",
      path: "/abs/x",
      ext: "",
    });
  });
});
