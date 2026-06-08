import { describe, expect, test } from "bun:test";
import {
  ExplainPermissionPolicyRequestSchema,
  PermissionPolicyActionSchema,
  PermissionPolicyDecisionSchema,
  PermissionPolicyListResponseSchema,
  PermissionPolicyRuleSchema,
  SavePermissionPolicyRuleRequestSchema,
} from "./permissionPolicy";

describe("Permission policy protocol schemas", () => {
  test("parses policy rules and list responses", () => {
    expect(PermissionPolicyActionSchema.options).toEqual(["allow", "ask", "deny"]);

    const rule = PermissionPolicyRuleSchema.parse({
      id: "deny-rm",
      scope: "global",
      agentId: null,
      toolId: "process.exec",
      category: null,
      commandPrefix: "rm ",
      action: "deny",
      enabled: true,
      reason: "destructive command",
      createdAt: "2026-05-07T10:00:00.000Z",
      updatedAt: "2026-05-07T10:00:00.000Z",
    });

    expect(PermissionPolicyListResponseSchema.parse({ items: [rule] }).items).toHaveLength(1);
  });

  test("parses save and explain requests", () => {
    expect(SavePermissionPolicyRuleRequestSchema.parse({
      id: "allow-read",
      toolId: "file.read",
      action: "allow",
      enabled: false,
    })).toMatchObject({
      id: "allow-read",
      action: "allow",
      enabled: false,
    });

    expect(ExplainPermissionPolicyRequestSchema.parse({
      toolId: "process.exec",
      command: "rm -rf tmp",
    })).toEqual({
      toolId: "process.exec",
      command: "rm -rf tmp",
    });
  });

  test("parses decisions and rejects unknown fields", () => {
    expect(PermissionPolicyDecisionSchema.parse({
      action: "ask",
      matchedRule: null,
      reason: "No permission policy matched; defaulting to ask.",
    }).matchedRule).toBeNull();

    expect(() => SavePermissionPolicyRuleRequestSchema.parse({
      toolId: "file.read",
      action: "maybe",
    })).toThrow();
    expect(() => ExplainPermissionPolicyRequestSchema.parse({
      toolId: "file.read",
      unexpected: true,
    })).toThrow();
  });
});
