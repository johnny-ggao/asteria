import { describe, expect, test } from "bun:test";
import {
  AppErrorSchema,
  ErrorCodeSchema,
  type AppError,
  type ErrorCode,
} from "./error";

describe("AppError", () => {
  test("schema validates a minimal AppError", () => {
    const err: AppError = { code: "internal", message: "boom" };
    expect(AppErrorSchema.parse(err)).toEqual(err);
  });

  test("schema rejects unknown error code", () => {
    expect(() =>
      AppErrorSchema.parse({ code: "not_a_real_code", message: "x" }),
    ).toThrow();
  });

  test("ErrorCode covers Phase-1-relevant codes", () => {
    const codes: ErrorCode[] = [
      "auth.token_invalid",
      "internal",
      "internal.gateway_restarted",
      "internal.recovery_state_unavailable",
      "internal.shutdown",
      "attachment.file_required",
      "attachment.too_large",
      "attachment.not_found",
      "attachment.already_used",
      "run.not_recoverable",
    ];
    expect(codes.length).toBeGreaterThan(0);
  });

  test("ErrorCode covers current gateway and shell error codes", () => {
    const liveCodes: string[] = [
      "agent.file_content_required",
      "agent.file_unsupported",
      "ai_search.invalid_query",
      "artifact.invalid",
      "artifact.not_found",
      "auth.codex_expired",
      "auth.codex_not_signed_in",
      "attachment.not_found",
      "files.invalid_path",
      "files.read_failed",
      "hook.not_found",
      "guardrail.blocked",
      "invalid_request",
      "lsp.indexing",
      "lsp.no_project_config",
      "lsp.path_outside_workspace",
      "lsp.server_not_found",
      "lsp.unsupported_language",
      "mcp.not_found",
      "memory.file_backed",
      "memory.not_found",
      "memory.write_blocked_by_redactor",
      "model.test_invalid_input",
      "not_found",
      "permission_denied",
      "permission_policy.invalid",
      "permission_policy.not_found",
      "run_logs.invalid_status",
      "skill_catalog.import_failed",
      "skill_catalog.install_failed",
      "skill_catalog.invalid",
      "subagent_session.not_found",
      "tool.browser_not_connected",
      "web_search.invalid_settings",
      "web_search.test_failed",
      "workflow.already_completed",
      "workflow.approval_denied",
      "workflow.approval_not_found",
      "workflow.attachment_not_found",
      "workflow.conversation_not_found",
      "workflow.create_failed",
      "workflow.execution_failed",
      "workflow.feedback_not_found",
      "workflow.not_found",
      "workflow.not_resumable",
      "workflow.proposal_not_found",
      "workflow.reflection_not_found",
      "workflow.selection.already_selected",
      "workflow.selection.invalid_option",
      "workflow.selection.proposal_not_found",
    ];

    for (const code of liveCodes) {
      expect(ErrorCodeSchema.safeParse(code).success, code).toBe(true);
    }
  });

  test("mcp.not_connected parses as valid ErrorCode", () => {
    expect(ErrorCodeSchema.safeParse("mcp.not_connected").success).toBe(true);
  });

  test("tool.browser_not_connected parses as canonical browser ErrorCode", () => {
    expect(ErrorCodeSchema.parse("tool.browser_not_connected")).toBe(
      "tool.browser_not_connected",
    );
  });

  test("memory.scope_owner_mismatch parses as valid ErrorCode", () => {
    expect(ErrorCodeSchema.parse("memory.scope_owner_mismatch")).toBe(
      "memory.scope_owner_mismatch",
    );
  });

  test("memory.write_blocked_by_redactor parses as valid ErrorCode", () => {
    expect(ErrorCodeSchema.parse("memory.write_blocked_by_redactor")).toBe(
      "memory.write_blocked_by_redactor",
    );
  });

  test("AppErrorSchema accepts safe browser-not-connected diagnostics", () => {
    const parsed = AppErrorSchema.parse({
      code: "tool.browser_not_connected",
      message: "browser extension is not connected",
      details: {
        relayPort: 51425,
        connected: false,
        lastSeenAgeMs: 6_000,
        hasActiveTab: true,
        shellInstanceId: "shell-test",
        hint: "Open Chrome and enable the Vulture Browser Relay extension.",
      },
    });

    expect(parsed.details).toMatchObject({
      relayPort: 51425,
      shellInstanceId: "shell-test",
      hasActiveTab: true,
    });
  });

  test("mcp.resource_too_large parses as valid ErrorCode", () => {
    expect(ErrorCodeSchema.safeParse("mcp.resource_too_large").success).toBe(true);
  });

  test("mcp.error parses as valid ErrorCode", () => {
    expect(ErrorCodeSchema.safeParse("mcp.error").success).toBe(true);
  });

  test("mcp.invalid_input parses as valid ErrorCode", () => {
    expect(ErrorCodeSchema.safeParse("mcp.invalid_input").success).toBe(true);
  });

  test("mcp.capability_unavailable parses as valid ErrorCode", () => {
    expect(ErrorCodeSchema.safeParse("mcp.capability_unavailable").success).toBe(true);
  });

  test("AppErrorSchema accepts each new MCP error code", () => {
    const newCodes = [
      "mcp.not_connected",
      "mcp.resource_too_large",
      "mcp.error",
      "mcp.invalid_input",
      "mcp.capability_unavailable",
    ] as const;

    for (const code of newCodes) {
      const result = AppErrorSchema.safeParse({ code, message: "test error" });
      expect(result.success, `AppErrorSchema should accept code: ${code}`).toBe(true);
    }
  });
});
