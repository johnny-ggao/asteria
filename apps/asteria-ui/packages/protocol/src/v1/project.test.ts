import { describe, expect, test } from "bun:test";
import { WorkspaceSchema } from "./workspace";
import {
  ProjectListResponseSchema,
  ProjectSchema,
} from "./project";

describe("Project protocol schemas (M-A: workspace read-view alias)", () => {
  const validWorkspaceShape = {
    id: "my-project",
    name: "My Project",
    path: "/Users/dev/my-project",
    createdAt: "2026-05-19T10:00:00.000Z",
    updatedAt: "2026-05-19T12:00:00.000Z",
  };

  // Alias non-drift regression anchor: ProjectSchema and WorkspaceSchema
  // must parse the same valid object identically (M-A: project ≡ workspace 1:1).
  test("ProjectSchema accepts a valid workspace shape — alias non-drift anchor", () => {
    const parsed = ProjectSchema.parse(validWorkspaceShape);
    const workspaceParsed = WorkspaceSchema.parse(validWorkspaceShape);
    expect(parsed).toEqual(workspaceParsed);
  });

  test("ProjectSchema shape equals WorkspaceSchema shape (same keyof)", () => {
    // Verify both schemas share the same field set by parsing and comparing keys.
    const projectResult = ProjectSchema.parse(validWorkspaceShape);
    const workspaceResult = WorkspaceSchema.parse(validWorkspaceShape);
    expect(Object.keys(projectResult).toSorted()).toEqual(Object.keys(workspaceResult).toSorted());
  });

  test("ProjectSchema rejects missing required fields", () => {
    expect(() =>
      ProjectSchema.parse({ id: "my-project", name: "My Project" })
    ).toThrow();
  });

  test("ProjectSchema rejects invalid id (uppercase not slug)", () => {
    expect(() =>
      ProjectSchema.parse({ ...validWorkspaceShape, id: "My-Project" })
    ).toThrow();
  });

  test("ProjectSchema rejects empty name", () => {
    expect(() =>
      ProjectSchema.parse({ ...validWorkspaceShape, name: "" })
    ).toThrow();
  });

  test("ProjectSchema rejects invalid ISO-8601 date", () => {
    expect(() =>
      ProjectSchema.parse({ ...validWorkspaceShape, createdAt: "not-a-date" })
    ).toThrow();
  });

  test("ProjectListResponseSchema accepts valid list", () => {
    const result = ProjectListResponseSchema.parse({
      items: [validWorkspaceShape],
    });
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.id).toBe("my-project");
  });

  test("ProjectListResponseSchema accepts empty list", () => {
    const result = ProjectListResponseSchema.parse({ items: [] });
    expect(result.items).toHaveLength(0);
  });

  test("ProjectListResponseSchema strict() rejects extra keys", () => {
    expect(() =>
      ProjectListResponseSchema.parse({
        items: [validWorkspaceShape],
        extra: "unexpected",
      })
    ).toThrow();
  });

  test("ProjectListResponseSchema rejects missing items key", () => {
    expect(() => ProjectListResponseSchema.parse({})).toThrow();
  });
});
