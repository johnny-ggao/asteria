import { describe, expect, test } from "bun:test";
import {
  McpServerListResponseSchema,
  McpServerSchema,
  McpServerToolsResponseSchema,
  McpTrustSchema,
  SaveMcpServerRequestSchema,
  UpdateMcpServerRequestSchema,
  // PR-5b: MCP resource shapes
  McpResourceSchema,
  McpResourceTemplateSchema,
  McpResourceContentSchema,
  // PR-5b: MCP resources REST endpoint wrappers
  ListResourcesRequestSchema,
  ListResourcesResponseSchema,
  ListResourceTemplatesRequestSchema,
  ListResourceTemplatesResponseSchema,
  ReadResourceRequestSchema,
  ReadResourceResponseSchema,
} from "./mcpServer";

describe("MCP server protocol schemas", () => {
  test("parses server views with runtime status", () => {
    expect(McpTrustSchema.options).toEqual(["trusted", "ask", "disabled"]);

    const server = McpServerSchema.parse({
      id: "echo",
      profileId: "default",
      name: "Echo",
      transport: "stdio",
      command: "bun",
      args: ["run", "server.ts"],
      cwd: "/tmp/vulture",
      env: { EXAMPLE: "1" },
      // new HTTP fields — zero/null defaults for stdio rows
      url: null,
      bearerTokenEnvVar: null,
      httpHeaders: {},
      envHttpHeaders: {},
      startupTimeoutMs: null,
      toolTimeoutMs: null,
      required: false,
      trust: "ask",
      enabled: true,
      enabledTools: null,
      disabledTools: [],
      createdAt: "2026-05-06T00:00:00.000Z",
      updatedAt: "2026-05-06T00:01:00.000Z",
      runtime: {
        status: "connected",
        lastError: null,
        toolCount: 1,
        updatedAt: "2026-05-06T00:02:00.000Z",
      },
    });

    expect(McpServerListResponseSchema.parse({ items: [server] }).items[0]?.id).toBe("echo");
  });

  test("parses save, update, and tools responses", () => {
    expect(SaveMcpServerRequestSchema.parse({
      id: "echo",
      name: "Echo",
      transport: "stdio",
      command: "bun",
      args: ["run", "server.ts"],
      cwd: null,
      env: {},
      trust: "trusted",
      enabled: true,
      enabledTools: ["echo"],
      disabledTools: [],
    }).enabledTools).toEqual(["echo"]);

    expect(UpdateMcpServerRequestSchema.parse({
      trust: "disabled",
      enabled: false,
      disabledTools: ["write_file"],
    }).disabledTools).toEqual(["write_file"]);

    expect(McpServerToolsResponseSchema.parse({
      items: [{ name: "echo", description: "Echo input", enabled: true }],
    }).items[0]?.enabled).toBe(true);
  });

  test("rejects invalid transport, status, and extra fields", () => {
    // "websocket" is still invalid after enum widens to include "streamable_http"
    expect(() => SaveMcpServerRequestSchema.parse({
      id: "echo",
      name: "Echo",
      transport: "websocket",
      command: "bun",
    })).toThrow();

    expect(() => McpServerSchema.parse({
      id: "echo",
      profileId: "default",
      name: "Echo",
      transport: "stdio",
      command: "bun",
      args: [],
      cwd: null,
      env: {},
      url: null,
      bearerTokenEnvVar: null,
      httpHeaders: {},
      envHttpHeaders: {},
      startupTimeoutMs: null,
      toolTimeoutMs: null,
      required: false,
      trust: "ask",
      enabled: true,
      enabledTools: null,
      disabledTools: [],
      createdAt: "2026-05-06T00:00:00.000Z",
      updatedAt: "2026-05-06T00:01:00.000Z",
      runtime: {
        status: "paused",
        lastError: null,
        toolCount: 0,
        updatedAt: null,
      },
    })).toThrow();

    expect(() => McpServerListResponseSchema.parse({
      items: [],
      total: 0,
    })).toThrow();
  });

  // ---- Task 1 & 2: streamable_http transport + mutex refinement ----

  test("parses streamable_http save with url and optional bearer/headers", () => {
    const parsed = SaveMcpServerRequestSchema.parse({
      id: "perplexity",
      name: "Perplexity",
      transport: "streamable_http",
      url: "https://api.example.com/mcp",
      bearerTokenEnvVar: "PERPLEXITY_API_KEY",
      httpHeaders: { "X-Client": "vulture" },
      envHttpHeaders: { "X-Trace": "TRACE_ID" },
      startupTimeoutMs: 5000,
      toolTimeoutMs: 30_000,
      required: false,
    });
    expect(parsed.transport).toBe("streamable_http");
    expect(parsed.url).toBe("https://api.example.com/mcp");
    expect(parsed.bearerTokenEnvVar).toBe("PERPLEXITY_API_KEY");
  });

  test("rejects streamable_http save without url", () => {
    expect(() =>
      SaveMcpServerRequestSchema.parse({
        id: "perplexity",
        name: "Perplexity",
        transport: "streamable_http",
      }),
    ).toThrow(/url/i);
  });

  test("rejects stdio save carrying http-only fields (mutex)", () => {
    expect(() =>
      SaveMcpServerRequestSchema.parse({
        id: "echo",
        name: "Echo",
        transport: "stdio",
        command: "bun",
        url: "https://nope.example.com",
      }),
    ).toThrow(/streamable_http/i);
  });

  test("rejects streamable_http save carrying stdio-only fields (mutex)", () => {
    expect(() =>
      SaveMcpServerRequestSchema.parse({
        id: "perplexity",
        name: "Perplexity",
        transport: "streamable_http",
        url: "https://api.example.com/mcp",
        command: "bun",
      }),
    ).toThrow(/stdio/i);
  });

  test("McpServerSchema accepts streamable_http view with HTTP fields", () => {
    const server = McpServerSchema.parse({
      id: "perplexity",
      profileId: "default",
      name: "Perplexity",
      transport: "streamable_http",
      command: "",
      args: [],
      cwd: null,
      env: {},
      url: "https://api.example.com/mcp",
      bearerTokenEnvVar: "PERPLEXITY_API_KEY",
      httpHeaders: {},
      envHttpHeaders: {},
      startupTimeoutMs: null,
      toolTimeoutMs: null,
      required: false,
      trust: "ask",
      enabled: true,
      enabledTools: null,
      disabledTools: [],
      createdAt: "2026-05-15T00:00:00.000Z",
      updatedAt: "2026-05-15T00:00:00.000Z",
      runtime: { status: "disconnected", lastError: null, toolCount: 0, updatedAt: null },
    });
    expect(server.url).toBe("https://api.example.com/mcp");
  });
});

// ---- PR-5b: MCP resource shapes ----

describe("McpResourceSchema", () => {
  test("parses a full resource with all optional fields", () => {
    const resource = McpResourceSchema.parse({
      uri: "file:///tmp/notes.txt",
      name: "notes",
      title: "My Notes",
      description: "A text file",
      mimeType: "text/plain",
      size: 1024,
      annotations: { role: "assistant" },
    });
    expect(resource.uri).toBe("file:///tmp/notes.txt");
    expect(resource.name).toBe("notes");
    expect(resource.annotations).toEqual({ role: "assistant" });
  });

  test("parses a minimal resource with only uri", () => {
    const resource = McpResourceSchema.parse({ uri: "file:///tmp/empty.txt" });
    expect(resource.uri).toBe("file:///tmp/empty.txt");
    expect(resource.name).toBeUndefined();
  });

  test("rejects resource with empty uri", () => {
    expect(() => McpResourceSchema.parse({ uri: "" })).toThrow();
  });

  test("rejects resource with extra unknown fields (strict)", () => {
    expect(() => McpResourceSchema.parse({ uri: "file:///tmp/a.txt", unknownField: true })).toThrow();
  });
});

describe("McpResourceTemplateSchema", () => {
  test("parses a full resource template", () => {
    const tmpl = McpResourceTemplateSchema.parse({
      uriTemplate: "file:///repos/{owner}/{repo}/blob/{branch}/{path}",
      name: "github-file",
      title: "GitHub File",
      description: "A file in a GitHub repo",
      mimeType: "text/plain",
      annotations: { category: "code" },
    });
    expect(tmpl.uriTemplate).toBe("file:///repos/{owner}/{repo}/blob/{branch}/{path}");
    expect(tmpl.annotations).toEqual({ category: "code" });
  });

  test("parses a minimal template with only uriTemplate", () => {
    const tmpl = McpResourceTemplateSchema.parse({ uriTemplate: "mem://{key}" });
    expect(tmpl.uriTemplate).toBe("mem://{key}");
    expect(tmpl.name).toBeUndefined();
  });

  test("rejects template with empty uriTemplate", () => {
    expect(() => McpResourceTemplateSchema.parse({ uriTemplate: "" })).toThrow();
  });

  test("rejects template with extra unknown fields (strict)", () => {
    expect(() => McpResourceTemplateSchema.parse({ uriTemplate: "a://{x}", extra: 1 })).toThrow();
  });
});

describe("McpResourceContentSchema", () => {
  test("parses text content", () => {
    const content = McpResourceContentSchema.parse({
      uri: "file:///tmp/a.txt",
      mimeType: "text/plain",
      text: "hello world",
    });
    expect("text" in content && content.text).toBe("hello world");
  });

  test("parses blob content", () => {
    const content = McpResourceContentSchema.parse({
      uri: "file:///tmp/img.png",
      mimeType: "image/png",
      blob: "aGVsbG8=",
    });
    expect("blob" in content && content.blob).toBe("aGVsbG8=");
  });

  test("rejects content missing both text and blob", () => {
    expect(() =>
      McpResourceContentSchema.parse({ uri: "file:///tmp/a.txt" }),
    ).toThrow();
  });

  test("rejects text content with empty uri", () => {
    expect(() =>
      McpResourceContentSchema.parse({ uri: "", text: "hi" }),
    ).toThrow();
  });

  test("rejects text content with extra unknown fields (strict)", () => {
    expect(() =>
      McpResourceContentSchema.parse({ uri: "file:///a.txt", text: "hi", extra: 1 }),
    ).toThrow();
  });
});

// ---- PR-5b: MCP resources REST endpoint wrappers ----

describe("ListResourcesRequestSchema", () => {
  test("parses with id and optional cursor", () => {
    const req = ListResourcesRequestSchema.parse({ id: "srv-1", cursor: "page2" });
    expect(req.id).toBe("srv-1");
    expect(req.cursor).toBe("page2");
  });

  test("parses with id and no cursor", () => {
    const req = ListResourcesRequestSchema.parse({ id: "srv-1" });
    expect(req.cursor).toBeUndefined();
  });

  test("rejects empty id", () => {
    expect(() => ListResourcesRequestSchema.parse({ id: "" })).toThrow();
  });
});

describe("ListResourcesResponseSchema", () => {
  test("parses with resources and null nextCursor", () => {
    const resp = ListResourcesResponseSchema.parse({
      resources: [{ uri: "file:///a.txt" }],
      nextCursor: null,
    });
    expect(resp.resources).toHaveLength(1);
    expect(resp.nextCursor).toBeNull();
  });

  test("parses with nextCursor and truncated flag", () => {
    const resp = ListResourcesResponseSchema.parse({
      resources: [],
      nextCursor: "tok_abc",
      truncated: true,
    });
    expect(resp.nextCursor).toBe("tok_abc");
    expect(resp.truncated).toBe(true);
  });

  test("rejects extra unknown fields (strict)", () => {
    expect(() =>
      ListResourcesResponseSchema.parse({ resources: [], nextCursor: null, extra: 1 }),
    ).toThrow();
  });
});

describe("ListResourceTemplatesRequestSchema", () => {
  test("parses with id and optional cursor", () => {
    const req = ListResourceTemplatesRequestSchema.parse({ id: "srv-2", cursor: "page3" });
    expect(req.id).toBe("srv-2");
    expect(req.cursor).toBe("page3");
  });

  test("rejects empty id", () => {
    expect(() => ListResourceTemplatesRequestSchema.parse({ id: "" })).toThrow();
  });
});

describe("ListResourceTemplatesResponseSchema", () => {
  test("parses with templates and string nextCursor", () => {
    const resp = ListResourceTemplatesResponseSchema.parse({
      resourceTemplates: [{ uriTemplate: "a://{x}" }],
      nextCursor: "next_tok",
    });
    expect(resp.resourceTemplates).toHaveLength(1);
    expect(resp.nextCursor).toBe("next_tok");
  });

  test("parses with null nextCursor and truncated false", () => {
    const resp = ListResourceTemplatesResponseSchema.parse({
      resourceTemplates: [],
      nextCursor: null,
      truncated: false,
    });
    expect(resp.truncated).toBe(false);
  });

  test("rejects extra unknown fields (strict)", () => {
    expect(() =>
      ListResourceTemplatesResponseSchema.parse({
        resourceTemplates: [],
        nextCursor: null,
        extra: 1,
      }),
    ).toThrow();
  });
});

describe("ReadResourceRequestSchema", () => {
  test("parses valid id and uri", () => {
    const req = ReadResourceRequestSchema.parse({
      id: "srv-1",
      uri: "file:///tmp/notes.txt",
    });
    expect(req.uri).toBe("file:///tmp/notes.txt");
  });

  test("rejects uri exceeding 4096 characters", () => {
    const longUri = "file:///" + "a".repeat(4090);
    expect(() =>
      ReadResourceRequestSchema.parse({ id: "srv-1", uri: longUri }),
    ).toThrow();
  });

  test("rejects uri containing null byte", () => {
    expect(() =>
      ReadResourceRequestSchema.parse({ id: "srv-1", uri: "file:///tmp/a\x00b.txt" }),
    ).toThrow();
  });

  test("rejects empty uri", () => {
    expect(() =>
      ReadResourceRequestSchema.parse({ id: "srv-1", uri: "" }),
    ).toThrow();
  });

  test("rejects empty id", () => {
    expect(() =>
      ReadResourceRequestSchema.parse({ id: "", uri: "file:///tmp/a.txt" }),
    ).toThrow();
  });
});

describe("ReadResourceResponseSchema", () => {
  test("parses with text contents and no truncated flag", () => {
    const resp = ReadResourceResponseSchema.parse({
      contents: [{ uri: "file:///a.txt", text: "hello" }],
    });
    expect(resp.contents).toHaveLength(1);
    expect(resp.truncated).toBeUndefined();
  });

  test("parses with blob content and truncated + reason", () => {
    const resp = ReadResourceResponseSchema.parse({
      contents: [{ uri: "file:///img.png", blob: "aGVsbG8=" }],
      truncated: true,
      reason: "size_limit_exceeded",
    });
    expect(resp.truncated).toBe(true);
    expect(resp.reason).toBe("size_limit_exceeded");
  });

  test("rejects invalid reason value", () => {
    expect(() =>
      ReadResourceResponseSchema.parse({
        contents: [],
        truncated: true,
        reason: "unknown_reason",
      }),
    ).toThrow();
  });

  test("rejects extra unknown fields (strict)", () => {
    expect(() =>
      ReadResourceResponseSchema.parse({ contents: [], extra: 1 }),
    ).toThrow();
  });
});
