import { describe, expect, test } from "bun:test";
import {
  BrowserCapabilitiesSchema,
  McpServerManifestSchema,
  RuntimeDiagnosticsSchema,
} from "./productOps";

describe("Product ops descriptor schemas", () => {
  test("parses browser capabilities responses", () => {
    const parsed = BrowserCapabilitiesSchema.parse({
      status: "partial",
      supportedTools: [
        {
          id: "browser.snapshot",
          label: "Browser Snapshot",
          description: "Capture the current browser state",
          risk: "approval",
          idempotent: true,
          sdkName: "browser_snapshot",
        },
      ],
      plannedCapabilities: ["multi-tab-session"],
    });

    expect(parsed.supportedTools[0]?.id).toBe("browser.snapshot");
    expect(() => BrowserCapabilitiesSchema.parse({ ...parsed, extra: true })).toThrow();
    expect(() => BrowserCapabilitiesSchema.parse({ ...parsed, status: "ready" })).toThrow();
  });

  test("parses MCP server manifests", () => {
    const parsed = McpServerManifestSchema.parse({
      name: "vulture-local-tools",
      protocol: "mcp",
      status: "planned",
      transport: "stdio",
      tools: [
        {
          name: "shell_exec",
          id: "shell.exec",
          label: "Shell Exec",
          description: "Run a shell command",
          category: "runtime",
          risk: "approval",
          idempotent: false,
        },
      ],
    });

    expect(parsed.tools[0]?.category).toBe("runtime");
    expect(() => McpServerManifestSchema.parse({ ...parsed, cli: "mcp-server" })).toThrow();
    expect(() => McpServerManifestSchema.parse({ ...parsed, protocol: "json-rpc" })).toThrow();
  });

  test("parses runtime diagnostics responses", () => {
    const parsed = RuntimeDiagnosticsSchema.parse({
      runtime: {
        bun: "1.3.11",
        node: "24.0.0",
        platform: "darwin",
        arch: "arm64",
      },
      executables: {
        bun: { available: true, path: "/usr/local/bin/bun" },
        node: { available: true, path: "/usr/local/bin/node" },
        git: { available: true, path: "/usr/bin/git" },
        python3: { available: false, path: null },
        python: { available: false, path: null },
      },
    });

    expect(parsed.executables.git.available).toBe(true);
    expect(() => RuntimeDiagnosticsSchema.parse({ ...parsed, executables: {} })).toThrow();
    expect(() => RuntimeDiagnosticsSchema.parse({ ...parsed, runtime: { ...parsed.runtime, node: "" } })).toThrow();
  });
});
