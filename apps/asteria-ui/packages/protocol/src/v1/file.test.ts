import { describe, expect, test } from "bun:test";
import { FileContentResponseSchema, FilesListResponseSchema } from "./file";

describe("Workspace file route schemas", () => {
  test("parses file list responses", () => {
    const parsed = FilesListResponseSchema.parse({
      paths: ["src/main.ts", "README.md"],
      truncated: false,
    });

    expect(parsed.paths).toEqual(["src/main.ts", "README.md"]);
    expect(() => FilesListResponseSchema.parse({ ...parsed, extra: true })).toThrow();
    expect(() => FilesListResponseSchema.parse({ paths: [""], truncated: false })).toThrow();
  });

  test("parses file content responses", () => {
    const parsed = FileContentResponseSchema.parse({
      path: "src/main.ts",
      content: "console.log('hello');",
      mimeType: "text/x-typescript",
      sizeBytes: 21,
    });

    expect(parsed.content).toContain("hello");
    expect(FileContentResponseSchema.parse({ ...parsed, content: null }).content).toBeNull();
    expect(() => FileContentResponseSchema.parse({ ...parsed, sizeBytes: -1 })).toThrow();
    expect(() => FileContentResponseSchema.parse({ ...parsed, path: "" })).toThrow();
  });
});
