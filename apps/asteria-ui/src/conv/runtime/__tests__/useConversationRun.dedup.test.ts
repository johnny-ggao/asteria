import { describe, expect, test } from "bun:test";
import { runReducer } from "../useConversationRun";
import type { RunEvent } from "../normalizeRunEvents";

describe("useConversationRun reducer deduplication", () => {
  const baseState = {
    status: "streaming" as const,
    events: [] as RunEvent[],
    lastEventId: undefined,
    seenKeys: new Set<string>(),
  };

  test("deduplicates events based on seq", () => {
    const event1: RunEvent = {
      runId: "run-1",
      seq: 1,
      createdAt: "2026-05-18T00:00:00Z",
      type: "text.delta",
    };

    const action1 = { type: "event" as const, event: event1, eventId: "evt-1" };

    // First dispatch should add the event
    const state1 = runReducer(baseState, action1);
    expect(state1.events).toHaveLength(1);
    expect(state1.seenKeys.has("seq:1")).toBe(true);

    // Second dispatch with same seq should be a no-op
    const state2 = runReducer(state1, action1);
    expect(state2.events).toHaveLength(1);
    expect(state2.seenKeys.size).toBe(1);
  });

  test("deduplicates based on eventId when seq is missing", () => {
    const event1: RunEvent = {
      runId: "run-1",
      seq: undefined as any, // Missing seq
      createdAt: "2026-05-18T00:00:00Z",
      type: "text.delta",
    };

    const action1 = { type: "event" as const, event: event1, eventId: "evt-abc" };

    // First dispatch should add
    const state1 = runReducer(baseState, action1);
    expect(state1.events).toHaveLength(1);
    expect(state1.seenKeys.has("id:evt-abc")).toBe(true);

    // Second dispatch with same eventId should be a no-op
    const state2 = runReducer(state1, action1);
    expect(state2.events).toHaveLength(1);
    expect(state2.seenKeys.size).toBe(1);
  });

  test("buffered delta seq does not collide with structured event seq", () => {
    // ADR-0014 D2 batch 4: buffered token deltas carry an in-memory buffer seq
    // (from 0), independent of the SQLite structured seq (also from 0). They must
    // be deduped in a separate namespace or a structured seq:0 swallows delta:0.
    const structured: RunEvent = {
      runId: "run-1",
      seq: 0,
      createdAt: "2026-05-18T00:00:00Z",
      type: "workflow.sdk.tool_input_available",
    };
    const delta: RunEvent = {
      runId: "run-1",
      seq: 0,
      createdAt: "2026-05-18T00:00:00Z",
      type: "workflow.sdk.text_delta",
      text: "Hi",
    } as RunEvent;

    const s1 = runReducer(baseState, { type: "event", event: structured, eventId: "evt-0" });
    const s2 = runReducer(s1, { type: "event", event: delta, eventId: undefined });

    expect(s2.events).toHaveLength(2);
    expect(s2.seenKeys.has("seq:0")).toBe(true);
    expect(s2.seenKeys.has("delta:0")).toBe(true);
  });

  test("buffered deltas dedup by buffer seq (reconnect full-snapshot replay)", () => {
    const delta: RunEvent = {
      runId: "run-1",
      seq: 0,
      createdAt: "2026-05-18T00:00:00Z",
      type: "reasoning.delta",
      text: "think",
    } as RunEvent;

    const s1 = runReducer(baseState, { type: "event", event: delta, eventId: undefined });
    const s2 = runReducer(s1, { type: "event", event: delta, eventId: undefined });

    expect(s2.events).toHaveLength(1);
    expect(s2.seenKeys.has("delta:0")).toBe(true);
  });

  test("buffered delta (no eventId) does not advance the lastEventId cursor", () => {
    // The Last-Event-ID continuation cursor must track only persisted structured
    // events (SQLite seq). Buffered deltas carry no SSE id, so reconnect resumes
    // structured from the last structured event and replays the delta snapshot.
    const structured: RunEvent = {
      runId: "run-1",
      seq: 5,
      createdAt: "2026-05-18T00:00:00Z",
      type: "workflow.sdk.tool_input_available",
    };
    const delta: RunEvent = {
      runId: "run-1",
      seq: 0,
      createdAt: "2026-05-18T00:00:01Z",
      type: "workflow.sdk.text_delta",
      text: "Hi",
    } as RunEvent;

    const s1 = runReducer(baseState, { type: "event", event: structured, eventId: "evt-5" });
    expect(s1.lastEventId).toBe("evt-5");
    const s2 = runReducer(s1, { type: "event", event: delta, eventId: undefined });
    expect(s2.lastEventId).toBe("evt-5");
  });

  test("accepts new events with different seq or eventId", () => {
    const event1: RunEvent = {
      runId: "run-1",
      seq: 1,
      createdAt: "2026-05-18T00:00:00Z",
      type: "text.delta",
    };
    const event2: RunEvent = {
      runId: "run-1",
      seq: 2,
      createdAt: "2026-05-18T00:00:01Z",
      type: "text.delta",
    };

    const state1 = runReducer(baseState, { type: "event", event: event1, eventId: "evt-1" });
    const state2 = runReducer(state1, { type: "event", event: event2, eventId: "evt-2" });

    expect(state2.events).toHaveLength(2);
    expect(state2.seenKeys.has("seq:1")).toBe(true);
    expect(state2.seenKeys.has("seq:2")).toBe(true);
  });
});
