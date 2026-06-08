import { describe, expect, test } from "bun:test";
import {
  SubagentPendingApprovalSchema,
  SubagentSessionListResponseSchema,
  SubagentSessionMessagesResponseSchema,
  SubagentSessionSchema,
  SubagentSessionStatusSchema,
} from "./subagentSession";

describe("Subagent session protocol schemas", () => {
  test("parses sessions with pending approvals", () => {
    expect(SubagentSessionStatusSchema.options).toEqual([
      "active",
      "completed",
      "failed",
      "cancelled",
    ]);

    const pendingApproval = SubagentPendingApprovalSchema.parse({
      runId: "wf-child",
      callId: "call-read",
      tool: "read",
      reason: "workflow approval required",
      approvalToken: "",
      seq: 0,
    });

    const session = SubagentSessionSchema.parse({
      id: "sub-1",
      parentConversationId: "conv-parent",
      parentRunId: "wf-parent",
      agentId: "agent-child",
      conversationId: "conv-child",
      label: "Researcher",
      title: "Review SDK docs",
      task: "Read the SDK docs.",
      status: "active",
      messageCount: 2,
      resultSummary: null,
      resultMessageId: null,
      completedAt: null,
      lastError: null,
      pendingApprovals: [pendingApproval],
      createdAt: "2026-05-06T00:00:00.000Z",
      updatedAt: "2026-05-06T00:01:00.000Z",
    });

    expect(SubagentSessionListResponseSchema.parse({ items: [session] }).items[0]?.id).toBe("sub-1");
  });

  test("parses session messages responses", () => {
    const body = SubagentSessionMessagesResponseSchema.parse({
      session: {
        id: "sub-1",
        parentConversationId: "conv-parent",
        parentRunId: "wf-parent",
        agentId: "agent-child",
        conversationId: "conv-child",
        label: "Researcher",
        title: null,
        task: null,
        status: "completed",
        messageCount: 1,
        resultSummary: "done",
        resultMessageId: "m-1",
        completedAt: "2026-05-06T00:02:00.000Z",
        lastError: null,
        pendingApprovals: [],
        createdAt: "2026-05-06T00:00:00.000Z",
        updatedAt: "2026-05-06T00:02:00.000Z",
      },
      items: [{
        id: "m-1",
        conversationId: "conv-child",
        role: "assistant",
        content: "done",
        runId: "wf-child",
        createdAt: "2026-05-06T00:02:00.000Z",
        attachments: [],
      }],
    });

    expect(body.items[0]?.content).toBe("done");
  });

  test("rejects invalid statuses, negative seq, and extra fields", () => {
    expect(() => SubagentSessionSchema.parse({
      id: "sub-1",
      parentConversationId: "conv-parent",
      parentRunId: "wf-parent",
      agentId: "agent-child",
      conversationId: "conv-child",
      label: "Researcher",
      title: null,
      task: null,
      status: "paused",
      messageCount: 0,
      resultSummary: null,
      resultMessageId: null,
      completedAt: null,
      lastError: null,
      pendingApprovals: [],
      createdAt: "2026-05-06T00:00:00.000Z",
      updatedAt: "2026-05-06T00:00:00.000Z",
    })).toThrow();

    expect(() => SubagentPendingApprovalSchema.parse({
      runId: "wf-child",
      callId: "call-read",
      tool: "read",
      reason: "workflow approval required",
      approvalToken: "",
      seq: -1,
    })).toThrow();

    expect(() => SubagentSessionListResponseSchema.parse({
      items: [],
      total: 0,
    })).toThrow();
  });
});
