import { z } from "zod";
import type { BrandedId } from "@vulture/common";
import { Iso8601Schema, type Iso8601 } from "./index";
import type { AgentId } from "./agent";
import { MessageSchema, type ConversationId } from "./conversation";
import { MemoryEntryScopeSchema, MemoryEntrySourceSchema } from "./memory";
import type { WorkspaceId } from "./workspace";

export type WorkflowRunId = BrandedId<"WorkflowRunId">;
export type WorkflowStageRecordId = BrandedId<"WorkflowStageRecordId">;
export type WorkflowEventId = BrandedId<"WorkflowEventId">;
export type WorkflowProposalId = BrandedId<"WorkflowProposalId">;
export type WorkflowSelectionId = BrandedId<"WorkflowSelectionId">;
export type WorkflowFeedbackId = BrandedId<"WorkflowFeedbackId">;
export type WorkflowReflectionId = BrandedId<"WorkflowReflectionId">;

// ADR-0009 D3/D8 (react-runtime/05 batch 4): the cognitive tiers planful /
// reflective / orchestrated were retired. The router only ever produced
// direct / tool. Legacy persisted values are normalized to `direct` on the
// backend (`_coerce_tier`).
export const WorkflowTierSchema = z.enum([
  "direct",
  "tool",
]);
export type WorkflowTier = z.infer<typeof WorkflowTierSchema>;

// ADR-0009 D3/D8 + ADR-0014 D6: the planner stages proposal / selection /
// reflection were retired with the cognitive planner. Production only advances
// through state / context / execution / feedback. Legacy DB rows carrying a
// retired stage coerce to `execution` on the backend read path (coerce_stage).
export const WorkflowStageSchema = z.enum([
  "state",
  "context",
  "execution",
  "feedback",
]);
export type WorkflowStage = z.infer<typeof WorkflowStageSchema>;

export const WorkflowRunStatusSchema = z.enum([
  "queued",
  "running",
  "awaiting_selection",
  "awaiting_approval",
  "recoverable",
  "succeeded",
  "failed",
  "cancelled",
]);
export type WorkflowRunStatus = z.infer<typeof WorkflowRunStatusSchema>;

export const WorkflowApprovalDecisionSchema = z.enum(["allow", "deny"]);
export type WorkflowApprovalDecision = z.infer<typeof WorkflowApprovalDecisionSchema>;

export const WorkflowApprovalRequestSchema = z
  .object({
    callId: z.string().min(1),
    decision: WorkflowApprovalDecisionSchema,
  })
  .strict();
export type WorkflowApprovalRequest = z.infer<typeof WorkflowApprovalRequestSchema>;

/**
 * Typed payload schema for `workflow.sdk.awaiting_approval` SSE events.
 *
 * This is a wire-format schema used for type-safe parsing of the event payload
 * in the gateway emit layer and UI consumers. It is intentionally separate from
 * `WorkflowEventSchema.payload` (which stays `z.unknown()` for all events).
 *
 * `agentChain` is a NEW field added for multi-agent orchestration: it carries
 * the ordered list of agent names that led to this approval request, so the UI
 * can show delegation context. Defaults to `[]` when absent for backwards
 * compatibility with existing gateway events that predate multi-agent.
 */
export const WorkflowSdkAwaitingApprovalPayloadSchema = z
  .object({
    callId: z.string().min(1),
    tool: z.string().min(1),
    input: z.unknown(),
    // Backend-computed unified diff for an `edit`-style approval (Plan 22-04 /
    // D-11). Null/absent for approvals that carry no diff (e.g. write_file).
    diff: z.string().nullable().optional(),
    agentChain: z.array(z.string().min(1)).default([]),
  })
  .strict();
export type WorkflowSdkAwaitingApprovalPayload = z.infer<
  typeof WorkflowSdkAwaitingApprovalPayloadSchema
>;

export const WorkflowRuntimeSubagentStartedPayloadSchema = z
  .object({
    subRunId: z.string().min(1),
    subAgentId: z.string().min(1),
    agentChain: z.array(z.string().min(1)),
    task: z.string(),
    parentToolCallId: z.string().min(1),
  })
  .strict();
export type WorkflowRuntimeSubagentStartedPayload = z.infer<
  typeof WorkflowRuntimeSubagentStartedPayloadSchema
>;

export const WorkflowRuntimeSubagentOutcomeSchema = z.enum([
  "completed",
  "failed",
  "timed_out",
  "cancelled",
]);
export type WorkflowRuntimeSubagentOutcome = z.infer<
  typeof WorkflowRuntimeSubagentOutcomeSchema
>;

export const WorkflowRuntimeSubagentCompletedPayloadSchema = z
  .object({
    subRunId: z.string().min(1),
    subAgentId: z.string().min(1),
    outcome: WorkflowRuntimeSubagentOutcomeSchema,
    finalText: z.string().optional(),
    error: z.string().optional(),
    durationMs: z.number().int().min(0),
  })
  .strict();
export type WorkflowRuntimeSubagentCompletedPayload = z.infer<
  typeof WorkflowRuntimeSubagentCompletedPayloadSchema
>;

export const WorkflowStageStatusSchema = z.enum([
  "pending",
  "running",
  "completed",
  "skipped",
  "failed",
  "waiting",
]);
export type WorkflowStageStatus = z.infer<typeof WorkflowStageStatusSchema>;

export const WorkflowEventSourceSchema = z.enum([
  "vulture",
  "sdk",
  "tool",
  "user",
  "policy",
]);
export type WorkflowEventSource = z.infer<typeof WorkflowEventSourceSchema>;

export const WorkflowRunSchema = z.object({
  id: z.string().min(1),
  conversationId: z.string().min(1),
  agentId: z.string().min(1),
  workspaceId: z.string().min(1).nullable(),
  tier: WorkflowTierSchema,
  status: WorkflowRunStatusSchema,
  currentStage: WorkflowStageSchema,
  selectedOptionId: z.string().min(1).nullable(),
  memoryEnabled: z.boolean().nullable().optional(),
  createdAt: Iso8601Schema,
  updatedAt: Iso8601Schema,
});
export type WorkflowRunDto = z.infer<typeof WorkflowRunSchema>;

export type WorkflowRun = Omit<
  z.infer<typeof WorkflowRunSchema>,
  "id" | "conversationId" | "agentId" | "workspaceId" | "createdAt" | "updatedAt"
> & {
  id: WorkflowRunId;
  conversationId: ConversationId;
  agentId: AgentId;
  workspaceId: WorkspaceId | null;
  createdAt: Iso8601;
  updatedAt: Iso8601;
};

export const WorkflowStageRecordSchema = z.object({
  id: z.string().min(1),
  workflowRunId: z.string().min(1),
  stage: WorkflowStageSchema,
  status: WorkflowStageStatusSchema,
  startedAt: Iso8601Schema.nullable(),
  completedAt: Iso8601Schema.nullable(),
  summary: z.string().nullable(),
  error: z.string().nullable(),
});
export type WorkflowStageRecord = Omit<
  z.infer<typeof WorkflowStageRecordSchema>,
  "id" | "workflowRunId" | "startedAt" | "completedAt"
> & {
  id: WorkflowStageRecordId;
  workflowRunId: WorkflowRunId;
  startedAt: Iso8601 | null;
  completedAt: Iso8601 | null;
};

export const WorkflowEventSchema = z.object({
  id: z.string().min(1),
  workflowRunId: z.string().min(1),
  stage: WorkflowStageSchema,
  type: z.string().min(1),
  source: WorkflowEventSourceSchema,
  payload: z.unknown(),
  seq: z.number().int().min(0),
  createdAt: Iso8601Schema,
});
export type WorkflowEvent = Omit<
  z.infer<typeof WorkflowEventSchema>,
  "id" | "workflowRunId" | "createdAt"
> & {
  id: WorkflowEventId;
  workflowRunId: WorkflowRunId;
  createdAt: Iso8601;
};

export const WorkflowProposalKindSchema = z.enum(["implicit", "full"]);
export type WorkflowProposalKind = z.infer<typeof WorkflowProposalKindSchema>;

export const WorkflowProposalRiskSchema = z.enum(["low", "medium", "high"]);
export type WorkflowProposalRisk = z.infer<typeof WorkflowProposalRiskSchema>;

export const WorkflowProposalCostSchema = z.enum(["low", "medium", "high"]);
export type WorkflowProposalCost = z.infer<typeof WorkflowProposalCostSchema>;

export const WorkflowProposalOptionSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    summary: z.string().min(1),
    steps: z.array(z.string().min(1)).min(1),
    expectedTools: z.array(z.string().min(1)),
    expectedFiles: z.array(z.string().min(1)).optional(),
    risk: WorkflowProposalRiskSchema,
    cost: WorkflowProposalCostSchema,
    reversible: z.boolean(),
    recommended: z.boolean(),
  })
  .strict();
export type WorkflowProposalOption = z.infer<typeof WorkflowProposalOptionSchema>;
export type WorkflowProposalOptionDto = z.infer<typeof WorkflowProposalOptionSchema>;

export const WorkflowProposalSchema = z
  .object({
    id: z.string().min(1),
    workflowRunId: z.string().min(1),
    kind: WorkflowProposalKindSchema,
    tier: WorkflowTierSchema,
    goal: z.string().min(1),
    assumptions: z.array(z.string().min(1)),
    options: z.array(WorkflowProposalOptionSchema).min(1),
    recommendedOptionId: z.string().min(1),
    requiresUserSelection: z.boolean(),
    selectionReason: z.string().min(1),
    createdAt: Iso8601Schema,
  })
  .strict();
export type WorkflowProposalDto = z.infer<typeof WorkflowProposalSchema>;
export type WorkflowProposal = Omit<
  z.infer<typeof WorkflowProposalSchema>,
  "id" | "workflowRunId" | "createdAt"
> & {
  id: WorkflowProposalId;
  workflowRunId: WorkflowRunId;
  createdAt: Iso8601;
};

export const WorkflowSelectionActorSchema = z.enum(["system", "user", "policy"]);
export type WorkflowSelectionActor = z.infer<typeof WorkflowSelectionActorSchema>;

export const WorkflowSelectionModeSchema = z.enum([
  "auto",
  "approval_required",
  "user_confirmed",
]);
export type WorkflowSelectionMode = z.infer<typeof WorkflowSelectionModeSchema>;

export const WorkflowSelectionSchema = z
  .object({
    id: z.string().min(1),
    workflowRunId: z.string().min(1),
    proposalId: z.string().min(1),
    selectedOptionId: z.string().min(1),
    selectedBy: WorkflowSelectionActorSchema,
    mode: WorkflowSelectionModeSchema,
    reason: z.string().min(1),
    createdAt: Iso8601Schema,
  })
  .strict();
export type WorkflowSelection = Omit<
  z.infer<typeof WorkflowSelectionSchema>,
  "id" | "workflowRunId" | "proposalId" | "createdAt"
> & {
  id: WorkflowSelectionId;
  workflowRunId: WorkflowRunId;
  proposalId: WorkflowProposalId;
  createdAt: Iso8601;
};

export const WorkflowFeedbackOutcomeSchema = z.enum([
  "succeeded",
  "failed",
  "cancelled",
  "interrupted",
]);
export type WorkflowFeedbackOutcome = z.infer<typeof WorkflowFeedbackOutcomeSchema>;

export const WorkflowFailureSourceSchema = z.enum([
  "model",
  "tool",
  "policy",
  "user",
  "runtime",
]);
export type WorkflowFailureSource = z.infer<typeof WorkflowFailureSourceSchema>;

export const WorkflowToolOutcomeSchema = z.enum([
  "completed",
  "failed",
  "blocked",
  "approved",
  "rejected",
]);
export type WorkflowToolOutcome = z.infer<typeof WorkflowToolOutcomeSchema>;

export const WorkflowFeedbackSchema = z
  .object({
    id: z.string().min(1),
    workflowRunId: z.string().min(1),
    outcome: WorkflowFeedbackOutcomeSchema,
    selectedOptionId: z.string().min(1).optional(),
    completedSteps: z.array(z.string().min(1)),
    failedSteps: z.array(z.object({
      step: z.string().min(1),
      reason: z.string().min(1),
      source: WorkflowFailureSourceSchema,
    })),
    toolSummary: z.array(z.object({
      tool: z.string().min(1),
      outcome: WorkflowToolOutcomeSchema,
      sideEffect: z.boolean(),
    })),
    usage: z.unknown().optional(),
    userFeedback: z.object({
      rating: z.enum(["up", "down"]).optional(),
      note: z.string().min(1).optional(),
    }).optional(),
    createdAt: Iso8601Schema,
  })
  .strict();
export type WorkflowFeedbackDto = z.infer<typeof WorkflowFeedbackSchema>;
export type WorkflowFeedback = Omit<
  z.infer<typeof WorkflowFeedbackSchema>,
  "id" | "workflowRunId" | "createdAt"
> & {
  id: WorkflowFeedbackId;
  workflowRunId: WorkflowRunId;
  createdAt: Iso8601;
};

export const WorkflowReflectionSchema = z
  .object({
    id: z.string().min(1),
    workflowRunId: z.string().min(1),
    successAssessment: z.enum(["complete", "partial", "failed"]),
    unresolvedItems: z.array(z.string().min(1)),
    failureCategory: z.enum([
      "context_insufficient",
      "tool_failure",
      "permission_blocked",
      "model_error",
      "runtime_error",
      "user_changed_goal",
    ]).optional(),
    memorySuggestions: z.array(z.object({
      scope: MemoryEntryScopeSchema,
      content: z.string().min(1),
      reason: z.string().min(1),
      confidence: z.number().min(0).max(1),
    })),
    evalCandidates: z.array(z.object({
      name: z.string().min(1),
      scenario: z.string().min(1),
      expectedBehavior: z.string().min(1),
      source: z.enum(["failure", "high_value_success", "user_feedback"]),
    })),
    nextRunHints: z.array(z.string().min(1)),
    createdAt: Iso8601Schema,
  })
  .strict();
export type WorkflowReflectionDto = z.infer<typeof WorkflowReflectionSchema>;
export type WorkflowReflectionMemorySuggestionDto =
  z.infer<typeof WorkflowReflectionSchema>["memorySuggestions"][number];
export type WorkflowReflection = Omit<
  z.infer<typeof WorkflowReflectionSchema>,
  "id" | "workflowRunId" | "createdAt"
> & {
  id: WorkflowReflectionId;
  workflowRunId: WorkflowRunId;
  createdAt: Iso8601;
};

export const CreateWorkflowRequestSchema = z
  .object({
    conversationId: z.string().min(1),
    agentId: z.string().min(1),
    workspaceId: z.string().min(1).optional(),
    input: z.string().min(1),
    attachmentIds: z.array(z.string().min(1)).optional(),
    tierHint: WorkflowTierSchema.optional(),
    memoryEnabled: z.boolean().nullable().optional(),
  })
  .strict();
export type CreateWorkflowRequest = z.infer<typeof CreateWorkflowRequestSchema>;

export const CreateWorkflowChatResponseSchema = z
  .object({
    run: WorkflowRunSchema,
    message: MessageSchema,
    eventStreamUrl: z.string().min(1),
  })
  .strict();
export type CreateWorkflowChatResponse = z.infer<typeof CreateWorkflowChatResponseSchema>;

export const CreateWorkflowResponseSchema = z.union([
  WorkflowRunSchema,
  CreateWorkflowChatResponseSchema,
]);
export type CreateWorkflowResponse = z.infer<typeof CreateWorkflowResponseSchema>;

export const WorkflowRunListResponseSchema = z
  .object({
    items: z.array(WorkflowRunSchema),
  })
  .strict();
export type WorkflowRunListResponse = z.infer<typeof WorkflowRunListResponseSchema>;

export const SelectWorkflowRequestSchema = z
  .object({
    optionId: z.string().min(1),
  })
  .strict();
export type SelectWorkflowRequest = z.infer<typeof SelectWorkflowRequestSchema>;

/**
 * User-supplied rating attached to a workflow's feedback record.
 * `rating` defaults to undefined to allow clearing a previous rating; at
 * least one of `rating` / `note` should be provided in practice.
 */
export const UpdateWorkflowUserFeedbackRequestSchema = z
  .object({
    rating: z.enum(["up", "down"]).optional(),
    note: z.string().min(1).optional(),
  })
  .strict()
  .refine(
    (value) => value.rating !== undefined || value.note !== undefined,
    { message: "rating or note is required" },
  );
export type UpdateWorkflowUserFeedbackRequest = z.infer<
  typeof UpdateWorkflowUserFeedbackRequestSchema
>;

export const WorkflowEventsResponseSchema = z
  .object({
    items: z.array(WorkflowEventSchema),
  })
  .strict();
export type WorkflowEventsResponse = z.infer<typeof WorkflowEventsResponseSchema>;

export const WorkflowFeedbackResponseSchema = WorkflowFeedbackSchema;
export type WorkflowFeedbackResponse = z.infer<typeof WorkflowFeedbackResponseSchema>;

export const WorkflowReflectionResponseSchema = WorkflowReflectionSchema;
export type WorkflowReflectionResponse = z.infer<typeof WorkflowReflectionResponseSchema>;

export const ContextProvenanceEntrySchema = z
  .object({
    scope: MemoryEntryScopeSchema,
    key: z.string().min(1),
    source: MemoryEntrySourceSchema,
  })
  .strict();
export type ContextProvenanceEntry = z.infer<typeof ContextProvenanceEntrySchema>;

export const ContextBuiltContextSchema = z
  .object({
    contextPrompt: z.string().nullable(),
    provenance: z.array(ContextProvenanceEntrySchema),
    truncated: z.boolean().default(false),
  })
  .strict();
export type ContextBuiltContext = z.infer<typeof ContextBuiltContextSchema>;

export const WorkflowContextBuiltPayloadSchema = z
  .object({
    context: ContextBuiltContextSchema.nullable(),
  })
  .strict();
export type WorkflowContextBuiltPayload = z.infer<typeof WorkflowContextBuiltPayloadSchema>;

/* ============================================================================
 * SSE Wire-Format Contract
 *
 * Source of truth for translating canonical persisted workflow events into
 * the wire shape consumed by the frontend (apps/desktop-ui).
 *
 * Two distinct concerns kept in one place so both ends stay aligned:
 *
 *   1. WORKFLOW_WIRE_TYPE_ALIASES — internal type → wire type.
 *      e.g. `workflow.sdk.reasoning_delta` → `reasoning.delta`. The wire
 *      type matches what OpenAI Agents SDK / Vercel AI SDK ecosystems
 *      expect, so frontend matchers stay terse.
 *
 *   2. WORKFLOW_WIRE_LIFT_KEYS — for each wire type, which payload keys
 *      should be promoted to the top level of the SSE frame so the
 *      frontend can read them via `readField(ev, "key")` without diving
 *      into `payload`.
 *
 *   3. WORKFLOW_STREAMABLE_CANONICAL_TYPES — the allowlist of canonical
 *      event types the SSE writer is permitted to emit. Anything NOT in
 *      this set is suppressed from the live stream (DB persistence stays
 *      complete — audit / replay endpoints still see everything).
 *
 * Loading this from the shared protocol package removes a long-standing
 * mirror between `apps/gateway/src/routes/workflowEventWire.ts` and
 * `apps/desktop-ui/src/hooks/useRunStream.ts`.
 * ========================================================================= */

export const WORKFLOW_WIRE_TYPE_ALIASES: Readonly<Record<string, string>> = {
  // Reasoning — AI SDK ReasoningUIPart
  "workflow.sdk.reasoning_delta": "reasoning.delta",
  "workflow.sdk.reasoning_done": "reasoning.done",

  // Tool lifecycle — Vercel AI SDK 6.x tool part states
  "workflow.sdk.tool_input_available": "tool.input-available",
  "workflow.sdk.tool_output_available": "tool.output-available",
  "workflow.sdk.tool_output_error": "tool.output-error",

  // Approval gate — pydantic-ai DeferredToolRequests pause
  "workflow.sdk.awaiting_approval": "tool.ask",
};

export const WORKFLOW_WIRE_LIFT_KEYS: Readonly<Record<string, readonly string[]>> = {
  "reasoning.delta": ["text", "itemId"],
  "reasoning.done": ["text", "itemId"],

  "tool.ask": ["callId", "tool", "input", "diff"],
  "tool.input-available": ["callId", "name", "input"],
  "tool.output-available": ["callId", "name", "input", "output", "durationMs"],
  "tool.output-error": ["callId", "name", "input", "errorText", "durationMs"],

  // Gateway passthrough types: no alias (literal type used for terminal/content
  // detection in useConversationRun.ts:288 and useRunStream.ts:73), but lift
  // the payload field so top-level readers (normalizeRunEvents.ts → partsToTurnProps.ts)
  // can access event.text / event.finalText without diving into payload.
  // Gateway sdkProjection.ts:67 → append("workflow.sdk.text_delta", { text })
  // Gateway sdkProjection.ts:128 → append("workflow.sdk.completed", { finalText })
  // C-1 (RATIFIED 2026-05-19): completed lifts ["finalText"] ONLY.
  "workflow.sdk.text_delta": ["text"],
  "workflow.sdk.completed": ["finalText"],
};

/**
 * Canonical event types that the SSE writer is allowed to push to clients.
 *
 * Anything not in this set is suppressed from the live SSE channel; the
 * event still lands in `workflow_events` (DB), so audit, replay, and the
 * JSON `GET /v1/workflows/:id/events` endpoint are unaffected.
 *
 * If you add a new event type that the frontend should consume, add it
 * here AND make sure `useRunStream.ts` / `buildTimeline.ts` know what to
 * do with it.
 */
export const WORKFLOW_STREAMABLE_CANONICAL_TYPES: ReadonlySet<string> = new Set([
  // Handshake — first frame after subscribe so clients see "run exists"
  // even before any work happens. Frontend does not parse it.
  "workflow.created",

  // Streaming content
  "workflow.sdk.text_delta",
  "workflow.sdk.reasoning_delta",
  "workflow.sdk.reasoning_done",
  "workflow.sdk.tool_input_available",
  "workflow.sdk.tool_output_available",
  "workflow.sdk.tool_output_error",

  // Workflow interaction
  "workflow.sdk.awaiting_approval",
  "workflow.sdk.guardrail_triggered",
  "workflow.sdk.lifecycle",
  "workflow.approval.user_decision",
  "workflow.context.built",
  "workflow.feedback.recorded",
  "workflow.reflection.recorded",
  "workflow.artifact.created",
  "workflow.agent.handoff",
  "workflow.skill.active_changed",
  // Emitted by the model-driven WriteTodo tool to publish the current plan.
  "workflow.todo.updated",

  // Terminal status signals
  "workflow.sdk.completed",
  "workflow.sdk.failed",
  "workflow.cancelled",
  "workflow.recoverable",

  // Multi-agent orchestration lifecycle
  "workflow.runtime.subagent.started",
  "workflow.runtime.subagent.completed",

  // Test / demo mode parity
  "workflow.fake.completed",
]);

export function isStreamableCanonicalEvent(type: string): boolean {
  return WORKFLOW_STREAMABLE_CANONICAL_TYPES.has(type);
}
