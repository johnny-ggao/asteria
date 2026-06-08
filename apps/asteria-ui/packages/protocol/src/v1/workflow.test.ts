import { describe, expect, test } from "bun:test";
import {
  CreateWorkflowRequestSchema,
  CreateWorkflowResponseSchema,
  SelectWorkflowRequestSchema,
  WorkflowApprovalRequestSchema,
  WorkflowEventSchema,
  WorkflowEventsResponseSchema,
  WorkflowFeedbackSchema,
  WorkflowProposalSchema,
  WorkflowReflectionSchema,
  WorkflowRunListResponseSchema,
  WorkflowRunSchema,
  WorkflowSelectionSchema,
  WorkflowSdkAwaitingApprovalPayloadSchema,
  WorkflowStageRecordSchema,
  WorkflowRuntimeSubagentStartedPayloadSchema,
  WorkflowRuntimeSubagentCompletedPayloadSchema,
  ContextBuiltContextSchema,
  ContextProvenanceEntrySchema,
  WorkflowContextBuiltPayloadSchema,
  isStreamableCanonicalEvent,
} from "./workflow";

describe("workflow protocol schemas", () => {
  test("CreateWorkflowRequest accepts a minimal user input", () => {
    const parsed = CreateWorkflowRequestSchema.parse({
      conversationId: "c-1",
      agentId: "local-work-agent",
      input: "Explain this repository",
    });

    expect(parsed).toEqual({
      conversationId: "c-1",
      agentId: "local-work-agent",
      input: "Explain this repository",
    });
  });

  test("CreateWorkflowRequest accepts optional attachment ids", () => {
    const parsed = CreateWorkflowRequestSchema.parse({
      conversationId: "c-1",
      agentId: "local-work-agent",
      input: "Review this image",
      attachmentIds: ["att-1", "att-2"],
    });

    expect(parsed.attachmentIds).toEqual(["att-1", "att-2"]);
  });

  test("CreateWorkflowRequest rejects extra keys", () => {
    expect(() =>
      CreateWorkflowRequestSchema.parse({
        conversationId: "c-1",
        agentId: "local-work-agent",
        input: "Explain this repository",
        unexpected: true,
      }),
    ).toThrow();
  });

  test("CreateWorkflowResponse accepts direct run and chat envelopes", () => {
    const run = {
      id: "wf-1",
      conversationId: "c-1",
      agentId: "a-1",
      workspaceId: null,
      tier: "direct",
      status: "succeeded",
      currentStage: "execution",
      selectedOptionId: null,
      memoryEnabled: null,
      createdAt: "2026-05-06T00:00:00.000Z",
      updatedAt: "2026-05-06T00:00:01.000Z",
    } as const;

    expect(CreateWorkflowResponseSchema.parse(run)).toEqual(run);
    const parsed = CreateWorkflowResponseSchema.parse({
      run,
      message: {
        id: "msg-1",
        conversationId: run.conversationId,
        role: "user",
        content: "hello",
        runId: null,
        createdAt: "2026-05-06T00:00:00.000Z",
      },
      eventStreamUrl: `/v1/workflows/${run.id}/events`,
    });

    expect("eventStreamUrl" in parsed).toBe(true);
    expect(() => CreateWorkflowResponseSchema.parse({ run })).toThrow();
  });

  test("WorkflowApprovalRequest accepts allow/deny decisions and rejects invalid values", () => {
    expect(
      WorkflowApprovalRequestSchema.parse({ callId: "c-shell", decision: "allow" }),
    ).toEqual({ callId: "c-shell", decision: "allow" });
    expect(WorkflowApprovalRequestSchema.parse({ callId: "c-shell", decision: "deny" }).decision)
      .toBe("deny");
    expect(() =>
      WorkflowApprovalRequestSchema.parse({ callId: "c-shell", decision: "maybe" }),
    ).toThrow();
    expect(() =>
      WorkflowApprovalRequestSchema.parse({ callId: "", decision: "allow" }),
    ).toThrow();
    expect(() =>
      WorkflowApprovalRequestSchema.parse({
        callId: "c-shell",
        decision: "allow",
        extra: "nope",
      }),
    ).toThrow();
  });

  test("WorkflowRun accepts awaiting_selection and selected option", () => {
    const parsed = WorkflowRunSchema.parse({
      id: "wf-1",
      conversationId: "c-1",
      agentId: "a-1",
      workspaceId: "w-1",
      tier: "tool",
      status: "awaiting_selection",
      currentStage: "execution",
      selectedOptionId: "opt-1",
      memoryEnabled: false,
      createdAt: "2026-05-06T00:00:00.000Z",
      updatedAt: "2026-05-06T00:00:00.000Z",
    });

    expect(parsed.tier).toBe("tool");
    expect(parsed.status).toBe("awaiting_selection");
  });

  test("WorkflowStageRecord rejects invalid stage status", () => {
    expect(() =>
      WorkflowStageRecordSchema.parse({
        id: "wfs-1",
        workflowRunId: "wf-1",
        stage: "execution",
        status: "started",
        startedAt: null,
        completedAt: null,
        summary: null,
        error: null,
      }),
    ).toThrow();
  });

  test("WorkflowEvent requires a source and monotonically stored seq shape", () => {
    const parsed = WorkflowEventSchema.parse({
      id: "wfe-1",
      workflowRunId: "wf-1",
      stage: "execution",
      type: "execution.fake.completed",
      source: "vulture",
      payload: { finalText: "ok" },
      seq: 0,
      createdAt: "2026-05-06T00:00:00.000Z",
    });

    expect(parsed.source).toBe("vulture");
    expect(parsed.seq).toBe(0);
  });

  test("workflow list and event response schemas reject extra fields", () => {
    const run = WorkflowRunSchema.parse({
      id: "wf-1",
      conversationId: "c-1",
      agentId: "a-1",
      workspaceId: null,
      tier: "direct",
      status: "succeeded",
      currentStage: "execution",
      selectedOptionId: null,
      memoryEnabled: null,
      createdAt: "2026-05-06T00:00:00.000Z",
      updatedAt: "2026-05-06T00:00:01.000Z",
    });
    const event = WorkflowEventSchema.parse({
      id: "wfe-1",
      workflowRunId: run.id,
      stage: "execution",
      type: "execution.fake.completed",
      source: "vulture",
      payload: { finalText: "ok" },
      seq: 0,
      createdAt: "2026-05-06T00:00:00.000Z",
    });

    expect(WorkflowRunListResponseSchema.parse({ items: [run] }).items).toHaveLength(1);
    expect(WorkflowEventsResponseSchema.parse({ items: [event] }).items).toHaveLength(1);
    expect(() => WorkflowRunListResponseSchema.parse({ items: [run], total: 1 })).toThrow();
    expect(() => WorkflowEventsResponseSchema.parse({ items: [event], cursor: null })).toThrow();
  });

  test("WorkflowProposal accepts structured options and selection requirement", () => {
    const parsed = WorkflowProposalSchema.parse({
      id: "proposal-1",
      workflowRunId: "wf-1",
      kind: "full",
      tier: "tool",
      goal: "Implement proposal selection",
      assumptions: ["Repository is writable"],
      options: [
        {
          id: "option-1",
          title: "Implement minimal flow",
          summary: "Persist proposal and gate execution on selection.",
          steps: ["Create migration", "Add route policy"],
          expectedTools: ["sqlite", "bun test"],
          expectedFiles: ["apps/gateway/src/routes/workflows.ts"],
          risk: "low",
          cost: "low",
          reversible: true,
          recommended: true,
        },
      ],
      recommendedOptionId: "option-1",
      requiresUserSelection: false,
      selectionReason: "Low-risk reversible work can be selected automatically.",
      createdAt: "2026-05-06T00:00:00.000Z",
    });

    expect(parsed.kind).toBe("full");
    expect(parsed.options[0]?.recommended).toBe(true);
  });

  test("WorkflowSelection accepts auto and user-confirmed decisions", () => {
    const parsed = WorkflowSelectionSchema.parse({
      id: "selection-1",
      workflowRunId: "wf-1",
      proposalId: "proposal-1",
      selectedOptionId: "option-1",
      selectedBy: "user",
      mode: "user_confirmed",
      reason: "User chose option-1",
      createdAt: "2026-05-06T00:00:00.000Z",
    });

    expect(parsed.selectedBy).toBe("user");
    expect(parsed.mode).toBe("user_confirmed");
  });

  test("SelectWorkflowRequest rejects empty option ids and extra keys", () => {
    expect(SelectWorkflowRequestSchema.parse({ optionId: "option-1" })).toEqual({
      optionId: "option-1",
    });
    expect(() => SelectWorkflowRequestSchema.parse({ optionId: "" })).toThrow();
    expect(() =>
      SelectWorkflowRequestSchema.parse({ optionId: "option-1", reason: "extra" }),
    ).toThrow();
  });

  test("WorkflowFeedback accepts deterministic runtime facts", () => {
    const parsed = WorkflowFeedbackSchema.parse({
      id: "wff-1",
      workflowRunId: "wf-1",
      outcome: "failed",
      selectedOptionId: "option-1",
      completedSteps: ["execution"],
      failedSteps: [{ step: "execution", reason: "tool denied", source: "policy" }],
      toolSummary: [{ tool: "write", outcome: "blocked", sideEffect: true }],
      usage: { inputTokens: 1, outputTokens: 2, totalTokens: 3 },
      userFeedback: { rating: "down", note: "not enough context" },
      createdAt: "2026-05-06T00:00:00.000Z",
    });

    expect(parsed.outcome).toBe("failed");
    expect(parsed.failedSteps[0]?.source).toBe("policy");
  });

  test("WorkflowReflection accepts memory suggestions and eval candidates", () => {
    const parsed = WorkflowReflectionSchema.parse({
      id: "wfr-1",
      workflowRunId: "wf-1",
      successAssessment: "partial",
      unresolvedItems: ["rerun tests"],
      failureCategory: "tool_failure",
      memorySuggestions: [
        {
          scope: "conversation",
          content: "Remember the user's preferred editor for this thread.",
          reason: "User stated a thread-local preference.",
          confidence: 0.75,
        },
        {
          scope: "project",
          content: "Run gateway tests before merging workflow changes.",
          reason: "A workflow failed in tests.",
          confidence: 0.8,
        },
      ],
      evalCandidates: [
        {
          name: "workflow-tool-failure",
          scenario: "SDK tool fails during execution.",
          expectedBehavior: "Workflow records failed feedback and reflection.",
          source: "failure",
        },
      ],
      nextRunHints: ["Inspect tool errors first."],
      createdAt: "2026-05-06T00:00:00.000Z",
    });

    expect(parsed.failureCategory).toBe("tool_failure");
    expect(parsed.memorySuggestions[0]?.scope).toBe("conversation");
    expect(parsed.memorySuggestions[1]?.confidence).toBe(0.8);
  });
});

describe("WorkflowSdkAwaitingApprovalPayloadSchema", () => {
  test("agentChain defaults to empty array when omitted", () => {
    const result = WorkflowSdkAwaitingApprovalPayloadSchema.parse({
      callId: "c1",
      tool: "write",
      input: { path: "/tmp/x" },
    });
    expect(result.agentChain).toEqual([]);
  });

  test("preserves agentChain when provided", () => {
    const result = WorkflowSdkAwaitingApprovalPayloadSchema.parse({
      callId: "c1",
      tool: "write",
      input: {},
      agentChain: ["manager", "coder"],
    });
    expect(result.agentChain).toEqual(["manager", "coder"]);
  });

  test("accepts a backend-computed diff (Plan 22-04 / D-11)", () => {
    const result = WorkflowSdkAwaitingApprovalPayloadSchema.parse({
      callId: "c1",
      tool: "edit",
      input: {},
      diff: "--- a.txt\n+++ a.txt\n@@\n-foo\n+bar\n",
    });
    expect(result.diff).toBe("--- a.txt\n+++ a.txt\n@@\n-foo\n+bar\n");
  });

  test("diff defaults to undefined when omitted (non-edit approvals)", () => {
    const result = WorkflowSdkAwaitingApprovalPayloadSchema.parse({
      callId: "c1",
      tool: "write",
      input: {},
    });
    expect(result.diff).toBeUndefined();
  });

  test("rejects missing required fields", () => {
    expect(() =>
      WorkflowSdkAwaitingApprovalPayloadSchema.parse({
        callId: "c1",
        // missing tool
        input: {},
      }),
    ).toThrow();
  });

  test("rejects extra keys (.strict())", () => {
    expect(() =>
      WorkflowSdkAwaitingApprovalPayloadSchema.parse({
        callId: "c1",
        tool: "write",
        input: {},
        unexpected: true,
      }),
    ).toThrow();
  });

  test("rejects empty string in agentChain", () => {
    expect(() =>
      WorkflowSdkAwaitingApprovalPayloadSchema.parse({
        callId: "c1",
        tool: "write",
        input: {},
        agentChain: ["manager", ""],
      }),
    ).toThrow();
  });
});

describe("WORKFLOW_WIRE_LIFT_KEYS — streamed-but-non-aliased content/terminal types", () => {
  // These two wire types are intentionally NOT in WORKFLOW_WIRE_TYPE_ALIASES
  // (terminal detection in useConversationRun.ts:288 and useRunStream.ts:73
  // matches the literal canonical type). They must appear in WORKFLOW_WIRE_LIFT_KEYS
  // so that normalizeRunEvents.ts hoists payload.text / payload.finalText to the
  // top level and partsToTurnProps.ts can read event.text / event.finalText.
  // Gateway sdkProjection.ts:67 emits text_delta with { text },
  // sdkProjection.ts:128 emits completed with { finalText }.
  // C-1 (RATIFIED 2026-05-19): completed lifts ["finalText"] ONLY — no resultMessageId.
  test("workflow.sdk.text_delta lifts text", () => {
    const { WORKFLOW_WIRE_LIFT_KEYS } = require("./workflow");
    expect(WORKFLOW_WIRE_LIFT_KEYS["workflow.sdk.text_delta"]).toEqual(["text"]);
  });

  test("workflow.sdk.completed lifts finalText only (no resultMessageId)", () => {
    const { WORKFLOW_WIRE_LIFT_KEYS } = require("./workflow");
    expect(WORKFLOW_WIRE_LIFT_KEYS["workflow.sdk.completed"]).toEqual(["finalText"]);
  });

  test("workflow.sdk.text_delta is NOT aliased (literal type detection must be preserved)", () => {
    const { WORKFLOW_WIRE_TYPE_ALIASES } = require("./workflow");
    expect(WORKFLOW_WIRE_TYPE_ALIASES["workflow.sdk.text_delta"]).toBeUndefined();
  });

  test("workflow.sdk.completed is NOT aliased (terminal detection relies on literal type)", () => {
    const { WORKFLOW_WIRE_TYPE_ALIASES } = require("./workflow");
    expect(WORKFLOW_WIRE_TYPE_ALIASES["workflow.sdk.completed"]).toBeUndefined();
  });

  test("existing reasoning/tool lift keys are preserved", () => {
    const { WORKFLOW_WIRE_LIFT_KEYS } = require("./workflow");
    expect(WORKFLOW_WIRE_LIFT_KEYS["reasoning.delta"]).toEqual(["text", "itemId"]);
    expect(WORKFLOW_WIRE_LIFT_KEYS["reasoning.done"]).toEqual(["text", "itemId"]);
    // Plan 22-04 / D-11: the edit-approval diff is lifted to the SSE frame top level.
    expect(WORKFLOW_WIRE_LIFT_KEYS["tool.ask"]).toEqual(["callId", "tool", "input", "diff"]);
    expect(WORKFLOW_WIRE_LIFT_KEYS["tool.input-available"]).toEqual(["callId", "name", "input"]);
    expect(WORKFLOW_WIRE_LIFT_KEYS["tool.output-available"]).toEqual([
      "callId",
      "name",
      "input",
      "output",
      "durationMs",
    ]);
    expect(WORKFLOW_WIRE_LIFT_KEYS["tool.output-error"]).toEqual([
      "callId",
      "name",
      "input",
      "errorText",
      "durationMs",
    ]);
  });
});

describe("workflow.runtime.subagent.* events", () => {
  test("subagent.started is in streamable canonical events", () => {
    expect(isStreamableCanonicalEvent("workflow.runtime.subagent.started")).toBe(true);
  });

  test("subagent.completed is in streamable canonical events", () => {
    expect(isStreamableCanonicalEvent("workflow.runtime.subagent.completed")).toBe(true);
  });
});

describe("WorkflowRuntimeSubagentStartedPayloadSchema", () => {
  test("accepts well-formed payload", () => {
    const result = WorkflowRuntimeSubagentStartedPayloadSchema.parse({
      subRunId: "parent-worker-coder-1",
      subAgentId: "coder",
      agentChain: ["manager", "coder"],
      task: "查 README",
      parentToolCallId: "tc-1",
    });
    expect(result.subAgentId).toBe("coder");
    expect(result.agentChain).toEqual(["manager", "coder"]);
  });

  test("rejects missing required fields", () => {
    expect(() =>
      WorkflowRuntimeSubagentStartedPayloadSchema.parse({
        subRunId: "x",
        agentChain: [],
        task: "x",
        parentToolCallId: "x",
      }),
    ).toThrow();
  });
});

describe("WorkflowRuntimeSubagentCompletedPayloadSchema", () => {
  test("accepts completed outcome with finalText", () => {
    const result = WorkflowRuntimeSubagentCompletedPayloadSchema.parse({
      subRunId: "x",
      subAgentId: "coder",
      outcome: "completed",
      finalText: "done",
      durationMs: 1234,
    });
    expect(result.outcome).toBe("completed");
  });

  test("accepts failed outcome with error", () => {
    const result = WorkflowRuntimeSubagentCompletedPayloadSchema.parse({
      subRunId: "x",
      subAgentId: "coder",
      outcome: "failed",
      error: "boom",
      durationMs: 100,
    });
    expect(result.outcome).toBe("failed");
  });

  test("outcome enum includes completed/failed/timed_out/cancelled", () => {
    for (const outcome of ["completed", "failed", "timed_out", "cancelled"] as const) {
      expect(() =>
        WorkflowRuntimeSubagentCompletedPayloadSchema.parse({
          subRunId: "x",
          subAgentId: "coder",
          outcome,
          durationMs: 0,
        }),
      ).not.toThrow();
    }
  });
});

describe("workflow.context.built payload (Phase 13)", () => {
  test("provenance never contains value", () => {
    const parsed = ContextBuiltContextSchema.parse({
      contextPrompt: "User prefers dark mode",
      provenance: [{ scope: "user", key: "pref.theme", source: "manual" }],
      truncated: false,
    });

    expect(parsed.provenance[0]).not.toHaveProperty("value");
  });

  test("strict reject of value in provenance", () => {
    expect(() =>
      ContextProvenanceEntrySchema.parse({
        scope: "user",
        key: "pref.theme",
        source: "manual",
        value: "leaked",
      }),
    ).toThrow();
  });

  test("context can be null when nothing recalled", () => {
    expect(() =>
      WorkflowContextBuiltPayloadSchema.parse({ context: null }),
    ).not.toThrow();
  });

  test("truncated defaults to false on legacy payloads", () => {
    const parsed = ContextBuiltContextSchema.parse({
      contextPrompt: null,
      provenance: [],
    });

    expect(parsed.truncated).toBe(false);
  });
});
