import { describe, expect, test } from "bun:test";
import {
  UpdateWebSearchSettingsSchema,
  WebSearchProviderIdSchema,
  WebSearchSettingsResponseSchema,
  WebSearchSettingsSchema,
  WebSearchTestRequestSchema,
  WebSearchTestResultSchema,
} from "./webSearch";

describe("Web search protocol schemas", () => {
  test("parses settings responses", () => {
    expect(WebSearchProviderIdSchema.options).toEqual([
      "duckduckgo-html",
      "brave-api",
      "tavily-api",
      "perplexity-api",
      "gemini-search",
      "searxng",
    ]);

    const settings = WebSearchSettingsSchema.parse({
      provider: "duckduckgo-html",
      searxngBaseUrl: null,
      braveApiKey: null,
      tavilyApiKey: null,
      perplexityApiKey: null,
      geminiApiKey: null,
      updatedAt: "2026-05-07T10:00:00.000Z",
    });

    expect(WebSearchSettingsResponseSchema.parse({
      settings,
      providers: [{
        id: "duckduckgo-html",
        label: "DuckDuckGo",
        description: "Default",
        requiresBaseUrl: false,
        requiresApiKey: false,
      }],
    }).providers).toHaveLength(1);
  });

  test("parses update and test requests", () => {
    expect(UpdateWebSearchSettingsSchema.parse({
      provider: "searxng",
      searxngBaseUrl: " https://search.example.com ",
    })).toEqual({
      provider: "searxng",
      searxngBaseUrl: "https://search.example.com",
    });

    expect(WebSearchTestRequestSchema.parse({
      provider: "duckduckgo-html",
      query: " OpenAI Agents SDK ",
    })).toEqual({
      provider: "duckduckgo-html",
      query: "OpenAI Agents SDK",
    });
  });

  test("parses test results and rejects invalid providers", () => {
    expect(WebSearchTestResultSchema.parse({
      ok: true,
      provider: "duckduckgo-html",
      query: "OpenAI",
      resultCount: 1,
      sample: { title: "OpenAI", url: "https://openai.com" },
    }).ok).toBe(true);

    expect(() => UpdateWebSearchSettingsSchema.parse({
      provider: "google-real",
    })).toThrow();
    expect(WebSearchTestRequestSchema.parse({ query: " " })).toEqual({ query: "" });
  });
});
