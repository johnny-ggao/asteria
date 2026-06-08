import { z } from "zod";
import { Iso8601Schema } from "./index";

const NonEmptyStringSchema = z.string().trim().min(1);
const OptionalNullableStringSchema = NonEmptyStringSchema.nullable().optional();

export const PermissionPolicyActionSchema = z.enum(["allow", "ask", "deny"]);
export type PermissionPolicyAction = z.infer<typeof PermissionPolicyActionSchema>;

export const PermissionPolicyScopeSchema = z.enum(["global", "agent"]);
export type PermissionPolicyScope = z.infer<typeof PermissionPolicyScopeSchema>;

export const PermissionPolicyRuleSchema = z
  .object({
    id: NonEmptyStringSchema,
    scope: PermissionPolicyScopeSchema,
    agentId: NonEmptyStringSchema.nullable(),
    toolId: NonEmptyStringSchema.nullable(),
    category: NonEmptyStringSchema.nullable(),
    commandPrefix: NonEmptyStringSchema.nullable(),
    action: PermissionPolicyActionSchema,
    enabled: z.boolean(),
    reason: z.string().nullable(),
    createdAt: Iso8601Schema,
    updatedAt: Iso8601Schema,
  })
  .strict();
export type PermissionPolicyRule = z.infer<typeof PermissionPolicyRuleSchema>;

export const PermissionPolicyListResponseSchema = z
  .object({
    items: z.array(PermissionPolicyRuleSchema),
  })
  .strict();
export type PermissionPolicyListResponse = z.infer<typeof PermissionPolicyListResponseSchema>;

export const SavePermissionPolicyRuleRequestSchema = z
  .object({
    id: NonEmptyStringSchema.optional(),
    scope: PermissionPolicyScopeSchema.optional(),
    agentId: OptionalNullableStringSchema,
    toolId: OptionalNullableStringSchema,
    category: OptionalNullableStringSchema,
    commandPrefix: OptionalNullableStringSchema,
    action: PermissionPolicyActionSchema,
    enabled: z.boolean().optional(),
    reason: z.string().nullable().optional(),
  })
  .strict();
export type SavePermissionPolicyRuleRequest = z.infer<typeof SavePermissionPolicyRuleRequestSchema>;

export const ExplainPermissionPolicyRequestSchema = z
  .object({
    agentId: OptionalNullableStringSchema,
    toolId: OptionalNullableStringSchema,
    category: OptionalNullableStringSchema,
    command: OptionalNullableStringSchema,
  })
  .strict();
export type ExplainPermissionPolicyRequest = z.infer<typeof ExplainPermissionPolicyRequestSchema>;

export const PermissionPolicyDecisionSchema = z
  .object({
    action: PermissionPolicyActionSchema,
    matchedRule: PermissionPolicyRuleSchema.nullable(),
    reason: z.string(),
  })
  .strict();
export type PermissionPolicyDecision = z.infer<typeof PermissionPolicyDecisionSchema>;
