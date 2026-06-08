import { describe, expect, test } from "bun:test";
import {
  AiSearchDeltaEventDataSchema,
  AiSearchDoneEventDataSchema,
  AiSearchItemSchema,
  AiSearchItemTypeSchema,
  AiSearchResponseSchema,
  AiSearchSourcesEventDataSchema,
} from "./aiSearch";

describe("AI search protocol schemas", () => {
  test("parses local search responses", () => {
    expect(AiSearchItemTypeSchema.options).toEqual([
      "artifact",
      "memory",
      "message",
      "conversation",
    ]);

    const item = AiSearchItemSchema.parse({
      id: "artifact:art-1",
      type: "artifact",
      title: "Design token report",
      snippet: "Audit notes",
      score: 5,
      agentId: "agent-1",
      conversationId: "conv-1",
      artifactId: "art-1",
      runId: "wf-1",
    });

    expect(AiSearchResponseSchema.parse({
      query: "design token",
      items: [item],
    }).items[0]?.type).toBe("artifact");
  });

  test("rejects unknown item types and extra response fields", () => {
    expect(() => AiSearchItemSchema.parse({
      id: "bad",
      type: "file",
      title: "bad",
      snippet: "",
      score: 1,
      agentId: "agent-1",
    })).toThrow();

    expect(() => AiSearchResponseSchema.parse({
      query: "design",
      items: [],
      answer: "",
    })).toThrow();
  });

  test("parses stream event payloads", () => {
    expect(AiSearchSourcesEventDataSchema.parse({
      query: "design token",
      items: [{
        id: "message:m1",
        type: "message",
        title: "Design rollout",
        snippet: "Token audit",
        score: 80,
        agentId: "agent-1",
        conversationId: "conversation-1",
        messageId: "m1",
      }],
    }).items[0]?.type).toBe("message");

    expect(AiSearchDeltaEventDataSchema.parse({ text: "Use tokens." }).text).toBe("Use tokens.");
    expect(AiSearchDoneEventDataSchema.parse({ answer: "" }).answer).toBe("");
    expect(() => AiSearchDeltaEventDataSchema.parse({ text: "" })).toThrow();
    expect(() => AiSearchDoneEventDataSchema.parse({ answer: "ok", extra: true })).toThrow();
  });
});
