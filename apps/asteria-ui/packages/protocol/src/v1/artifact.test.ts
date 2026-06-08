import { describe, expect, test } from "bun:test";
import {
  ArtifactEntrySchema,
  ArtifactKindSchema,
  ArtifactsListResponseSchema,
  CreateArtifactRequestSchema,
} from "./artifact";

describe("Artifact protocol schemas", () => {
  test("parses artifact entries and list responses", () => {
    const artifact = ArtifactEntrySchema.parse({
      id: "art-1",
      runId: "wf-1",
      conversationId: "conv-1",
      agentId: "agent-1",
      kind: "text",
      title: "Report",
      mimeType: null,
      path: null,
      url: null,
      content: "done",
      metadata: { source: "workflow" },
      createdAt: "2026-05-07T10:00:00.000Z",
    });

    expect(artifact.kind).toBe("text");
    expect(ArtifactKindSchema.options).toEqual(["file", "text", "link", "data"]);
    expect(ArtifactsListResponseSchema.parse({ items: [artifact] }).items).toHaveLength(1);
  });

  test("parses create requests and trims required identifiers", () => {
    expect(CreateArtifactRequestSchema.parse({
      runId: " wf-1 ",
      conversationId: " conv-1 ",
      agentId: " agent-1 ",
      kind: "file",
      title: " patch.diff ",
      path: "patch.diff",
      metadata: { reviewed: true },
    })).toMatchObject({
      runId: "wf-1",
      conversationId: "conv-1",
      agentId: "agent-1",
      title: "patch.diff",
    });
  });

  test("rejects unknown fields and invalid artifact kinds", () => {
    expect(() => CreateArtifactRequestSchema.parse({
      runId: "wf-1",
      conversationId: "conv-1",
      agentId: "agent-1",
      kind: "image",
      title: "bad",
    })).toThrow();
    expect(() => ArtifactEntrySchema.parse({
      id: "art-1",
      runId: "wf-1",
      conversationId: "conv-1",
      agentId: "agent-1",
      kind: "text",
      title: "Report",
      mimeType: null,
      path: null,
      url: null,
      content: null,
      metadata: {},
      createdAt: "2026-05-07T10:00:00.000Z",
      extra: true,
    })).toThrow();
  });
});
