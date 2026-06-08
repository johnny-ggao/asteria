import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import { z } from "zod";

import {
  WORKFLOW_STREAMABLE_CANONICAL_TYPES,
  WORKFLOW_WIRE_LIFT_KEYS,
  WORKFLOW_WIRE_TYPE_ALIASES,
  WorkflowApprovalDecisionSchema,
  WorkflowApprovalRequestSchema,
  WorkflowEventSchema,
  WorkflowEventSourceSchema,
  WorkflowFeedbackSchema,
  WorkflowFailureSourceSchema,
  WorkflowProposalSchema,
  WorkflowProposalOptionSchema,
  WorkflowReflectionSchema,
  WorkflowRunSchema,
  WorkflowContextBuiltPayloadSchema,
  ContextBuiltContextSchema,
  ContextProvenanceEntrySchema,
  WorkflowRuntimeSubagentCompletedPayloadSchema,
  WorkflowRuntimeSubagentOutcomeSchema,
  WorkflowRuntimeSubagentStartedPayloadSchema,
  WorkflowSelectionSchema,
  WorkflowStageRecordSchema,
  WorkflowStageSchema,
  WorkflowStageStatusSchema,
  WorkflowTierSchema,
} from "../src/v1/workflow";
import {
  ConversationSchema,
  MessageAttachmentSchema,
  MessageSchema,
} from "../src/v1/conversation";
import { HookListItemSchema } from "../src/v1/hook";

type FieldEntry = {
  name: string;
  type: string;
  required: boolean;
  optional: boolean;
  nullable: boolean;
};

type EventEntry = {
  canonical_type: string;
  wire_alias: string | null;
  lifted_keys: string[];
  streamable: boolean;
  payload_fields: FieldEntry[];
};

type ContractDoc = {
  events: EventEntry[];
  non_event_schemas: {
    name: string;
    fields: FieldEntry[];
  }[];
};

const jsonOutputPath = resolve(import.meta.dir, "../wire-contract.json");

const WorkflowSdkTextDeltaPayloadSchema = z.object({ text: z.string() }).strict();
const WorkflowSdkReasoningDeltaPayloadSchema = z.object({
  text: z.string(),
  itemId: z.string().nullable(),
}).strict();
const WorkflowSdkReasoningDonePayloadSchema = WorkflowSdkReasoningDeltaPayloadSchema;
const WorkflowSdkToolInputAvailablePayloadSchema = z.object({
  callId: z.string(),
  name: z.string(),
  input: z.any(),
}).strict();
const WorkflowSdkToolOutputAvailablePayloadSchema = z.object({
  callId: z.string(),
  name: z.string(),
  input: z.any(),
  output: z.any(),
  durationMs: z.number().optional(),
}).strict();
const WorkflowSdkToolOutputErrorPayloadSchema = z.object({
  callId: z.string(),
  name: z.string(),
  input: z.any(),
  errorText: z.string(),
  durationMs: z.number().optional(),
}).strict();
const WorkflowSdkAwaitingApprovalPayloadSchema = z.object({
  callId: z.string(),
  tool: z.string(),
  input: z.any(),
  diff: z.string().nullable().optional(),
  agentChain: z.array(z.string()),
  request: WorkflowApprovalRequestSchema.nullable().optional(),
  decision: WorkflowApprovalDecisionSchema.nullable().optional(),
  subagentChain: z.array(z.string()).nullable().optional(),
  subagentChainIds: z.array(z.string()).nullable().optional(),
}).strict();
const WorkflowSdkUsagePayloadSchema = z.object({
  totalTokens: z.number(),
  inputTokens: z.number().nullable().optional(),
  outputTokens: z.number().nullable().optional(),
  cacheReadTokens: z.number().nullable().optional(),
  cacheWriteTokens: z.number().nullable().optional(),
}).strict();
const WorkflowSdkCompletedPayloadSchema = z.object({
  finalText: z.string(),
  usage: WorkflowSdkUsagePayloadSchema.nullable().optional(),
}).strict();
const WorkflowSdkFailedPayloadSchema = z.object({
  error: z.string(),
  source: WorkflowFailureSourceSchema.optional(),
}).strict();
const WorkflowSdkLifecyclePayloadSchema = z.object({
  name: z.string().optional(),
  message: z.string().optional(),
  data: z.any().optional(),
}).strict();
const WorkflowFeedbackRecordedPayloadSchema = z.object({
  feedback: WorkflowFeedbackSchema,
}).strict();
const WorkflowReflectionRecordedPayloadSchema = z.object({
  reflection: WorkflowReflectionSchema,
}).strict();
const WorkflowApprovalUserDecisionPayloadSchema = z.object({
  callId: z.string(),
  decision: WorkflowApprovalDecisionSchema,
}).strict();
const WorkflowArtifactCreatedPayloadSchema = z.object({
  id: z.string(),
  kind: z.string(),
  content: z.any().nullable().optional(),
  uri: z.string().nullable().optional(),
}).strict();
const WorkflowAgentHandoffPayloadSchema = z.object({
  fromAgentId: z.string(),
  toAgentId: z.string(),
}).strict();
const WorkflowSkillActiveChangedPayloadSchema = z
  .object({
    conversationId: z.string().min(1),
    skillName: z.string().min(1).nullable(),
    action: z.enum(["engaged", "cleared"]),
  })
  .strict();
const WorkflowTodoUpdatedPayloadSchema = z.object({
  items: z.array(z.any()),
}).strict();
const WorkflowCancelledPayloadSchema = z.object({
  reason: z.string().nullable().optional(),
}).strict();
const WorkflowRecoverablePayloadSchema = z.object({
  error: z.string(),
  canRetry: z.boolean(),
}).strict();
const WorkflowFakeCompletedPayloadSchema = z.object({
  finalText: z.string().nullable().optional(),
}).strict();
const WorkflowTierClassificationSchema = z.object({
  tier: WorkflowTierSchema,
  reasons: z.array(z.string()),
  safetyOverrides: z.array(z.string()),
}).strict();
const WorkflowCreatedPayloadSchema = z.object({
  runId: z.string().nullable().optional(),
  classification: WorkflowTierClassificationSchema.nullable().optional(),
}).strict();

const namedSchemas = new Map<z.ZodTypeAny, string>([
  [WorkflowTierClassificationSchema, "WorkflowTierClassification"],
  [WorkflowApprovalDecisionSchema, "WorkflowApprovalDecision"],
  [WorkflowApprovalRequestSchema, "WorkflowApprovalRequest"],
  [WorkflowEventSchema, "WorkflowEvent"],
  [WorkflowEventSourceSchema, "WorkflowEventSource"],
  [WorkflowFeedbackSchema, "WorkflowFeedbackEntry"],
  [WorkflowFailureSourceSchema, "WorkflowFailureSource"],
  [WorkflowProposalSchema, "WorkflowProposal"],
  [WorkflowProposalOptionSchema, "WorkflowProposalOption"],
  [WorkflowReflectionSchema, "WorkflowReflectionEntry"],
  [ContextBuiltContextSchema, "ContextBuiltContext"],
  [ContextProvenanceEntrySchema, "ContextProvenanceEntry"],
  [WorkflowRunSchema, "WorkflowRun"],
  [WorkflowRuntimeSubagentCompletedPayloadSchema, "WorkflowRuntimeSubagentCompletedPayload"],
  [WorkflowRuntimeSubagentOutcomeSchema, "WorkflowRuntimeSubagentOutcome"],
  [WorkflowRuntimeSubagentStartedPayloadSchema, "WorkflowRuntimeSubagentStartedPayload"],
  [WorkflowSdkAwaitingApprovalPayloadSchema, "WorkflowSdkAwaitingApprovalPayload"],
  [WorkflowSdkUsagePayloadSchema, "WorkflowSdkUsagePayload"],
  [WorkflowSelectionSchema, "WorkflowSelectionEntry"],
  [WorkflowStageRecordSchema, "WorkflowStageRecord"],
  [WorkflowStageSchema, "WorkflowStage"],
  [WorkflowStageStatusSchema, "WorkflowStageStatus"],
  [WorkflowTierSchema, "WorkflowTier"],
  [ConversationSchema, "Conversation"],
  [MessageAttachmentSchema, "MessageAttachment"],
  [MessageSchema, "Message"],
  [HookListItemSchema, "HookListItem"],
]);

const payloadSchemaByType: Record<string, z.ZodTypeAny> = {
  "workflow.created": WorkflowCreatedPayloadSchema,
  "workflow.sdk.text_delta": WorkflowSdkTextDeltaPayloadSchema,
  "workflow.sdk.reasoning_delta": WorkflowSdkReasoningDeltaPayloadSchema,
  "workflow.sdk.reasoning_done": WorkflowSdkReasoningDonePayloadSchema,
  "workflow.sdk.tool_input_available": WorkflowSdkToolInputAvailablePayloadSchema,
  "workflow.sdk.tool_output_available": WorkflowSdkToolOutputAvailablePayloadSchema,
  "workflow.sdk.tool_output_error": WorkflowSdkToolOutputErrorPayloadSchema,
  "workflow.sdk.awaiting_approval": WorkflowSdkAwaitingApprovalPayloadSchema,
  "workflow.sdk.guardrail_triggered": WorkflowSdkLifecyclePayloadSchema,
  "workflow.sdk.lifecycle": WorkflowSdkLifecyclePayloadSchema,
  "workflow.approval.user_decision": WorkflowApprovalUserDecisionPayloadSchema,
  "workflow.context.built": WorkflowContextBuiltPayloadSchema,
  "workflow.feedback.recorded": WorkflowFeedbackRecordedPayloadSchema,
  "workflow.reflection.recorded": WorkflowReflectionRecordedPayloadSchema,
  "workflow.artifact.created": WorkflowArtifactCreatedPayloadSchema,
  "workflow.agent.handoff": WorkflowAgentHandoffPayloadSchema,
  "workflow.skill.active_changed": WorkflowSkillActiveChangedPayloadSchema,
  "workflow.todo.updated": WorkflowTodoUpdatedPayloadSchema,
  "workflow.sdk.completed": WorkflowSdkCompletedPayloadSchema,
  "workflow.sdk.failed": WorkflowSdkFailedPayloadSchema,
  "workflow.cancelled": WorkflowCancelledPayloadSchema,
  "workflow.recoverable": WorkflowRecoverablePayloadSchema,
  "workflow.runtime.subagent.started": WorkflowRuntimeSubagentStartedPayloadSchema,
  "workflow.runtime.subagent.completed": WorkflowRuntimeSubagentCompletedPayloadSchema,
  "workflow.fake.completed": WorkflowFakeCompletedPayloadSchema,
  "workflow.failed": WorkflowSdkFailedPayloadSchema,
};

const nonEventSchemas: { name: string; schema: z.ZodTypeAny }[] = [
  { name: "WorkflowTierClassification", schema: WorkflowTierClassificationSchema },
  { name: "WorkflowApprovalRequest", schema: WorkflowApprovalRequestSchema },
  { name: "WorkflowProposal", schema: WorkflowProposalSchema },
  { name: "WorkflowProposalOption", schema: WorkflowProposalOptionSchema },
  { name: "WorkflowRun", schema: WorkflowRunSchema },
  { name: "WorkflowStageRecord", schema: WorkflowStageRecordSchema },
  { name: "WorkflowFeedbackEntry", schema: WorkflowFeedbackSchema },
  { name: "WorkflowReflectionEntry", schema: WorkflowReflectionSchema },
  { name: "WorkflowSdkUsagePayload", schema: WorkflowSdkUsagePayloadSchema },
  { name: "ContextBuiltContext", schema: ContextBuiltContextSchema },
  { name: "ContextProvenanceEntry", schema: ContextProvenanceEntrySchema },
  { name: "Message", schema: MessageSchema },
  { name: "MessageAttachment", schema: MessageAttachmentSchema },
  { name: "Conversation", schema: ConversationSchema },
  { name: "HookListItem", schema: HookListItemSchema },
];

function zodTypeName(schema: z.ZodTypeAny): string {
  const named = namedSchemas.get(schema);
  if (named !== undefined) {
    return named;
  }

  const def = schema._def as {
    type: string;
    innerType?: z.ZodTypeAny;
    element?: z.ZodTypeAny;
    valueType?: z.ZodTypeAny;
    options?: z.ZodTypeAny[];
    values?: unknown[];
    entries?: Record<string, unknown>;
    in?: z.ZodTypeAny;
    out?: z.ZodTypeAny;
  };

  switch (def.type) {
    case "string":
      return "string";
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    case "null":
      return "null";
    case "any":
      return "any";
    case "unknown":
      return "unknown";
    case "optional":
      return zodTypeName(def.innerType ?? z.unknown());
    case "nullable":
      return appendNull(zodTypeName(def.innerType ?? z.unknown()));
    case "default":
      return zodTypeName(def.innerType ?? z.unknown());
    case "array":
      return `${zodTypeName(def.element ?? z.unknown())}[]`;
    case "record":
      return `record<string, ${zodTypeName(def.valueType ?? z.unknown())}>`;
    case "enum": {
      const values = Object.values(def.entries ?? {});
      return values.map((value) => JSON.stringify(value)).join("|");
    }
    case "literal": {
      const values = def.values ?? [];
      return values.map((value) => JSON.stringify(value)).join("|");
    }
    case "union": {
      const options = def.options ?? [];
      return options.map(zodTypeName).join("|");
    }
    case "object":
      return "record<string, unknown>";
    case "pipe":
      return zodTypeName(def.out ?? def.in ?? z.unknown());
    default:
      return "unknown";
  }
}

function appendNull(typeName: string): string {
  return typeName.split("|").includes("null") ? typeName : `${typeName}|null`;
}

function zodFieldMetadata(schema: z.ZodTypeAny): Pick<FieldEntry, "required" | "optional" | "nullable"> {
  const metadata = { optional: false, nullable: false };
  let current = schema;

  while (true) {
    const def = current._def as { type: string; innerType?: z.ZodTypeAny; out?: z.ZodTypeAny };
    if (def.type === "optional" || def.type === "default") {
      metadata.optional = true;
      current = def.innerType ?? current;
      continue;
    }
    if (def.type === "nullable") {
      metadata.nullable = true;
      current = def.innerType ?? current;
      continue;
    }
    if (def.type === "pipe") {
      current = def.out ?? current;
      continue;
    }
    break;
  }

  return {
    required: !metadata.optional,
    optional: metadata.optional,
    nullable: metadata.nullable,
  };
}

function objectFields(schema: z.ZodTypeAny): FieldEntry[] {
  const unwrapped = unwrapObjectLike(schema);
  const shape = (unwrapped as z.ZodObject).shape;
  return Object.entries(shape).map(([name, fieldSchema]) => ({
    name,
    type: zodTypeName(fieldSchema as z.ZodTypeAny),
    ...zodFieldMetadata(fieldSchema as z.ZodTypeAny),
  }));
}

function unwrapObjectLike(schema: z.ZodTypeAny): z.ZodTypeAny {
  const def = schema._def as { type: string; innerType?: z.ZodTypeAny; out?: z.ZodTypeAny };
  if (def.type === "default" || def.type === "optional" || def.type === "nullable") {
    return unwrapObjectLike(def.innerType ?? schema);
  }
  if (def.type === "pipe") {
    return unwrapObjectLike(def.out ?? schema);
  }
  return schema;
}

function buildWireContractDoc(): ContractDoc {
  const canonicalTypes = [
    ...WORKFLOW_STREAMABLE_CANONICAL_TYPES,
    "workflow.failed",
  ];

  return {
    events: canonicalTypes.map((canonicalType) => {
      const wireAlias = WORKFLOW_WIRE_TYPE_ALIASES[canonicalType] ?? null;
      const liftKey = wireAlias ?? canonicalType;
      const payloadSchema = payloadSchemaByType[canonicalType] ?? z.object({}).strict();
      return {
        canonical_type: canonicalType,
        wire_alias: wireAlias,
        lifted_keys: [...(WORKFLOW_WIRE_LIFT_KEYS[liftKey] ?? [])],
        streamable: WORKFLOW_STREAMABLE_CANONICAL_TYPES.has(canonicalType),
        payload_fields: objectFields(payloadSchema),
      };
    }),
    non_event_schemas: nonEventSchemas.map(({ name, schema }) => ({
      name,
      fields: objectFields(schema),
    })),
  };
}

async function main() {
  const check = process.argv.includes("--check");
  const doc = buildWireContractDoc();
  const outputs = [
    {
      path: jsonOutputPath,
      content: `${JSON.stringify(doc, null, 2)}\n`,
    },
  ];

  if (check) {
    for (const output of outputs) {
      const existing = await readFile(output.path, "utf8").catch(() => null);
      if (existing !== output.content) {
        console.error(`Wire contract output is stale: ${output.path}`);
        console.error("Run: bun run wire-contract");
        process.exit(1);
      }
    }
    return;
  }

  for (const output of outputs) {
    await mkdir(dirname(output.path), { recursive: true });
    await writeFile(output.path, output.content);
  }
  console.log(`Wire contract written to ${jsonOutputPath}`);
}

await main();
process.exit(0);
