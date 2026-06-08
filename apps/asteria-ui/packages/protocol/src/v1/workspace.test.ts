import { describe, expect, test } from "bun:test";
import {
  WorkspaceSchema,
  WorkspaceListResponseSchema,
  SaveWorkspaceRequestSchema,
  type Workspace,
} from "./workspace";

describe("Workspace schema", () => {
  const sample: Workspace = {
    id: "vulture" as Workspace["id"],
    name: "Vulture",
    path: "/tmp/vulture-test-workspace",
    createdAt: "2026-04-26T00:00:00.000Z" as Workspace["createdAt"],
    updatedAt: "2026-04-26T00:00:00.000Z" as Workspace["updatedAt"],
  };

  test("parses a valid workspace", () => {
    expect(WorkspaceSchema.parse(sample)).toEqual(sample);
  });

  test("rejects empty path", () => {
    expect(() => WorkspaceSchema.parse({ ...sample, path: "" })).toThrow();
  });

  test("parses workspace list responses", () => {
    expect(WorkspaceListResponseSchema.parse({ items: [sample] }).items[0]?.id).toBe(sample.id);
    expect(() => WorkspaceListResponseSchema.parse({ items: [], total: 0 })).toThrow();
  });

  test("SaveWorkspaceRequest is name + path + id", () => {
    expect(
      SaveWorkspaceRequestSchema.parse({
        id: "vulture",
        name: "Vulture",
        path: "/tmp/vulture-test-workspace",
      }),
    ).toEqual({
      id: "vulture",
      name: "Vulture",
      path: "/tmp/vulture-test-workspace",
    });
  });
});
