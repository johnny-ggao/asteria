import { describe, expect, test } from "bun:test";
import {
  AuthModeSchema,
  AuthProfileSchema,
  AuthProfileStatusSchema,
  ConnectionKindSchema,
  ConnectionOAuthTokenSchema,
  ConnectionSchema,
  CreateConnectionSchema,
  CustomConnectionIdSchema,
  ModelCatalogEntrySchema,
  ModelInputTypeSchema,
  ModelSettingsResponseSchema,
  ModelTestRequestSchema,
  ModelTestResultSchema,
  SaveConnectionCredentialSchema,
  UpdateAuthOrderSchema,
  UpdateConnectionSchema,
  parseModelRefWithProfile,
  type AuthProfile,
  type ConnectionOAuthToken,
  type ModelCatalogEntry,
} from "./modelConfig";

describe("parseModelRefWithProfile", () => {
  test("parses provider, model, and explicit auth profile", () => {
    expect(parseModelRefWithProfile("openai/gpt-5.5@codex")).toEqual({
      raw: "openai/gpt-5.5@codex",
      modelRef: "openai/gpt-5.5",
      provider: "openai",
      model: "gpt-5.5",
      profileId: "codex",
      explicitProfile: true,
    });
  });

  test("keeps date suffixes as part of the model id", () => {
    expect(parseModelRefWithProfile("anthropic/claude-sonnet@20251001")).toEqual({
      raw: "anthropic/claude-sonnet@20251001",
      modelRef: "anthropic/claude-sonnet@20251001",
      provider: "anthropic",
      model: "claude-sonnet@20251001",
      explicitProfile: false,
    });
  });

  test("parses auth profile after a date-suffixed model id", () => {
    expect(parseModelRefWithProfile("anthropic/claude-sonnet@20251001@work")).toEqual({
      raw: "anthropic/claude-sonnet@20251001@work",
      modelRef: "anthropic/claude-sonnet@20251001",
      provider: "anthropic",
      model: "claude-sonnet@20251001",
      profileId: "work",
      explicitProfile: true,
    });
  });

  test("keeps local quant suffixes as part of the model id", () => {
    expect(parseModelRefWithProfile("ollama/gemma@q8_0")).toEqual({
      raw: "ollama/gemma@q8_0",
      modelRef: "ollama/gemma@q8_0",
      provider: "ollama",
      model: "gemma@q8_0",
      explicitProfile: false,
    });
  });

  test("parses auth profile after a quant-suffixed model id", () => {
    expect(parseModelRefWithProfile("ollama/gemma@q8_0@lab")).toEqual({
      raw: "ollama/gemma@q8_0@lab",
      modelRef: "ollama/gemma@q8_0",
      provider: "ollama",
      model: "gemma@q8_0",
      profileId: "lab",
      explicitProfile: true,
    });
  });

  test("defaults bare model ids to OpenAI", () => {
    expect(parseModelRefWithProfile("gpt-5.4")).toEqual({
      raw: "gpt-5.4",
      modelRef: "openai/gpt-5.4",
      provider: "openai",
      model: "gpt-5.4",
      explicitProfile: false,
    });
  });

  test("returns null for empty and invalid refs", () => {
    expect(parseModelRefWithProfile("")).toBeNull();
    expect(parseModelRefWithProfile("   ")).toBeNull();
    expect(parseModelRefWithProfile("/gpt-5.4")).toBeNull();
    expect(parseModelRefWithProfile("openai/")).toBeNull();
    expect(parseModelRefWithProfile("openai/gpt-5.4@")).toBeNull();
  });
});

describe("connection enums", () => {
  test("ConnectionKind aligns with pydantic-ai native classes", () => {
    expect(ConnectionKindSchema.options).toEqual([
      "anthropic",
      "google",
      "openai-chat",
      "openai-responses",
      "openai-compatible",
    ]);
  });

  test("AuthMode is api-key or chatgpt-oauth", () => {
    expect(AuthModeSchema.options).toEqual(["api-key", "chatgpt-oauth"]);
    expect(() => AuthModeSchema.parse("oauth")).toThrow();
    expect(() => AuthModeSchema.parse("token")).toThrow();
  });

  test("AuthProfileStatus options", () => {
    expect(AuthProfileStatusSchema.options).toEqual([
      "configured",
      "missing",
      "expired",
      "error",
      "unsupported",
    ]);
  });

  test("ModelInputType options", () => {
    expect(ModelInputTypeSchema.options).toEqual(["text", "image", "audio", "video", "document"]);
  });
});

describe("CustomConnectionIdSchema", () => {
  test("accepts namespaced custom ids", () => {
    expect(CustomConnectionIdSchema.parse("custom:my-vllm")).toBe("custom:my-vllm");
  });

  test("rejects bare ids, preset collisions, and empty suffix", () => {
    expect(() => CustomConnectionIdSchema.parse("my-vllm")).toThrow();
    expect(() => CustomConnectionIdSchema.parse("custom:")).toThrow();
    expect(() => CustomConnectionIdSchema.parse("openai")).toThrow();
  });
});

describe("ModelCatalogEntrySchema", () => {
  test("round-trips a rich entry", () => {
    const entry: ModelCatalogEntry = {
      id: "gpt-5.4",
      modelRef: "openai/gpt-5.4",
      name: "GPT-5.4",
      reasoning: true,
      input: ["text"],
      capabilities: { tools: true, structuredOutput: true, output: ["text"] },
      thinking: { minBudgetTokens: 1024, maxBudgetTokens: 32000, defaultBudgetTokens: 5000 },
      tags: ["推理"],
    };
    expect(ModelCatalogEntrySchema.parse(entry)).toEqual(entry);
  });

  test("rejects unknown fields (strict)", () => {
    expect(() =>
      ModelCatalogEntrySchema.parse({
        id: "gpt-5.5",
        modelRef: "openai/gpt-5.5",
        name: "GPT-5.5",
        reasoning: true,
        input: ["text"],
        compat: ["agents-sdk"],
      }),
    ).toThrow();
  });
});

describe("AuthProfileSchema", () => {
  test("round-trips a configured oauth profile", () => {
    const profile: AuthProfile = {
      id: "chatgpt-oauth",
      connectionId: "openai",
      mode: "chatgpt-oauth",
      label: "ChatGPT OAuth",
      status: "configured",
      email: "dev@example.com",
      expiresAt: 1770000000,
      message: "Signed in",
    };
    expect(AuthProfileSchema.parse(profile)).toEqual(profile);
  });

  test("rejects unknown fields", () => {
    expect(() =>
      AuthProfileSchema.parse({
        id: "openai-api-key",
        connectionId: "openai",
        mode: "api-key",
        label: "API key",
        status: "missing",
        accountLabel: "x",
      }),
    ).toThrow();
  });
});

describe("ConnectionSchema + ModelSettingsResponseSchema", () => {
  test("parses a connection with auth profiles", () => {
    const parsed = ModelSettingsResponseSchema.parse({
      connections: [
        {
          id: "openai",
          name: "OpenAI",
          kind: "openai-responses",
          baseUrl: "https://api.openai.com/v1",
          models: [
            {
              id: "gpt-5.5",
              modelRef: "openai/gpt-5.5",
              name: "GPT-5.5",
              reasoning: true,
              input: ["text", "image"],
              contextWindow: 400000,
              maxTokens: 128000,
            },
          ],
          authProfiles: [
            {
              id: "chatgpt-oauth",
              connectionId: "openai",
              mode: "chatgpt-oauth",
              label: "ChatGPT OAuth",
              status: "configured",
              email: "dev@example.com",
              expiresAt: 1770000000,
            },
          ],
          authOrder: ["chatgpt-oauth", "openai-api-key"],
          enabled: true,
        },
      ],
    });

    expect(parsed.connections[0]?.kind).toBe("openai-responses");
    expect(parsed.connections[0]?.authProfiles[0]?.mode).toBe("chatgpt-oauth");
    expect(parsed.connections[0]?.authOrder).toEqual(["chatgpt-oauth", "openai-api-key"]);
  });

  test("rejects connection without kind", () => {
    expect(() =>
      ConnectionSchema.parse({
        id: "openai",
        name: "OpenAI",
        models: [],
        authProfiles: [],
        authOrder: [],
        enabled: true,
      }),
    ).toThrow();
  });
});

describe("request schemas", () => {
  test("CreateConnection only allows openai-compatible with a valid baseUrl", () => {
    expect(
      CreateConnectionSchema.parse({
        name: "My vLLM",
        kind: "openai-compatible",
        baseUrl: "http://localhost:8000/v1",
        models: ["qwen2.5-72b"],
      }),
    ).toEqual({
      name: "My vLLM",
      kind: "openai-compatible",
      baseUrl: "http://localhost:8000/v1",
      models: ["qwen2.5-72b"],
    });
    expect(() =>
      CreateConnectionSchema.parse({ name: "x", kind: "anthropic", baseUrl: "https://x.com" }),
    ).toThrow();
    expect(() =>
      CreateConnectionSchema.parse({ name: "x", kind: "openai-compatible", baseUrl: "not-a-url" }),
    ).toThrow();
  });

  test("UpdateConnection accepts partial edits", () => {
    expect(UpdateConnectionSchema.parse({ enabled: false })).toEqual({ enabled: false });
    expect(UpdateConnectionSchema.parse({ baseUrl: null })).toEqual({ baseUrl: null });
  });

  test("SaveConnectionCredential requires a non-empty ASCII apiKey", () => {
    expect(SaveConnectionCredentialSchema.parse({ apiKey: "sk-x" })).toEqual({ apiKey: "sk-x" });
    expect(() => SaveConnectionCredentialSchema.parse({ apiKey: "  " })).toThrow();
    // Reject pasted Chinese / full-width chars (ascii-key guard).
    expect(() => SaveConnectionCredentialSchema.parse({ apiKey: "你的密钥sk-123" })).toThrow();
  });

  test("ConnectionOAuthToken carries the shell→backend handoff", () => {
    const tok: ConnectionOAuthToken = {
      accessToken: "at",
      refreshToken: "rt",
      idToken: "it",
      accountId: "acc",
      email: "dev@example.com",
      expiresAt: 1770000000,
    };
    expect(ConnectionOAuthTokenSchema.parse(tok)).toEqual(tok);
    expect(() =>
      ConnectionOAuthTokenSchema.parse({ accessToken: "at", refreshToken: "rt" }),
    ).toThrow();
  });

  test("UpdateAuthOrder uses connectionId", () => {
    expect(UpdateAuthOrderSchema.parse({ connectionId: "openai", authOrder: ["x"] })).toEqual({
      connectionId: "openai",
      authOrder: ["x"],
    });
    expect(() => UpdateAuthOrderSchema.parse({ authOrder: ["x"] })).toThrow();
  });

  test("ModelTest request/result", () => {
    expect(ModelTestRequestSchema.parse({ modelRef: " openai/gpt-5.5 " })).toEqual({
      modelRef: "openai/gpt-5.5",
    });
    expect(
      ModelTestResultSchema.parse({
        ok: true,
        connectionId: "openai",
        model: "gpt-5.5",
        profileId: "chatgpt-oauth",
        message: "ok",
      }),
    ).toEqual({
      ok: true,
      connectionId: "openai",
      model: "gpt-5.5",
      profileId: "chatgpt-oauth",
      message: "ok",
    });
    expect(() =>
      ModelTestResultSchema.parse({ ok: true, model: "gpt-5.5", message: "ok", raw: {} }),
    ).toThrow();
  });
});
