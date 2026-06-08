import { describe, expect, test } from "bun:test";
import {
  RunLogStatusFilterSchema,
  RunLogsListResponseSchema,
  RunTraceResponseSchema,
  RunResourceSchema,
  RunResourceStatusSchema,
} from "./runDiagnostics";

describe("Run diagnostics protocol schemas", () => {
  test("parses run log responses", () => {
    const run = RunResourceSchema.parse({
      id: "wf-1",
      conversationId: "conv-1",
      agentId: "agent-1",
      status: "running",
      triggeredByMessageId: "msg-1",
      resultMessageId: null,
      startedAt: "2026-05-07T10:00:00.000Z",
      endedAt: null,
      error: null,
      usage: null,
    });

    const parsed = RunLogsListResponseSchema.parse({
      items: [{
        run,
        conversationTitle: "Diagnostics",
        model: "gpt-5.4",
        eventCount: 3,
        toolCallCount: 1,
        approvalCount: 2,
        artifactCount: 1,
        subagentCount: 1,
      }],
      nextOffset: null,
    });

    expect(parsed.items[0]?.run.status).toBe("running");
    expect(RunResourceStatusSchema.options).toEqual([
      "queued",
      "running",
      "recoverable",
      "succeeded",
      "failed",
      "cancelled",
    ]);
    expect(RunLogStatusFilterSchema.options).toContain("active");
  });

  test("rejects unknown fields and invalid statuses", () => {
    expect(() => RunResourceSchema.parse({
      id: "wf-1",
      conversationId: "conv-1",
      agentId: "agent-1",
      status: "awaiting_approval",
      triggeredByMessageId: "msg-1",
      resultMessageId: null,
      startedAt: "2026-05-07T10:00:00.000Z",
      endedAt: null,
      error: null,
      usage: null,
    })).toThrow();

    expect(() => RunLogsListResponseSchema.parse({
      items: [],
      nextOffset: null,
      extra: true,
    })).toThrow();
  });

  test("parses workflow trace responses", () => {
    const body = RunTraceResponseSchema.parse({
      run: {
        id: "wf-1",
        conversationId: "conv-1",
        agentId: "agent-1",
        status: "running",
        triggeredByMessageId: "m-user",
        resultMessageId: null,
        startedAt: "2026-05-06T00:00:00.000Z",
        endedAt: null,
        error: null,
        usage: null,
      },
      messages: [{
        id: "m-user",
        conversationId: "conv-1",
        role: "user",
        content: "run workflow",
        runId: null,
        createdAt: "2026-05-06T00:00:00.000Z",
        attachments: [],
      }],
      events: [{
        type: "workflow.sdk.awaiting_approval",
        runId: "wf-1",
        workflowRunId: "wf-1",
        seq: 0,
        createdAt: "2026-05-06T00:00:01.000Z",
        stage: "execution",
        source: "sdk",
        callId: "call-1",
      }],
      recovery: null,
      subagentSessions: [{
        id: "sub-1",
        parentConversationId: "conv-1",
        parentRunId: "wf-1",
        agentId: "agent-child",
        conversationId: "conv-child",
        label: "Researcher",
        title: null,
        task: null,
        status: "active",
        messageCount: 0,
        resultSummary: null,
        resultMessageId: null,
        completedAt: null,
        lastError: null,
        pendingApprovals: [],
        createdAt: "2026-05-06T00:00:01.000Z",
        updatedAt: "2026-05-06T00:00:01.000Z",
      }],
      artifacts: [],
    });

    expect(body.events[0]?.callId).toBe("call-1");
    expect(body.subagentSessions[0]?.pendingApprovals).toEqual([]);
  });
});
