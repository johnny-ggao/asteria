import { z } from "zod";
import { Iso8601Schema } from "./index";

const NullableStringSchema = z.string().trim().nullable();

export const WebSearchProviderIdSchema = z.enum([
  "duckduckgo-html",
  "brave-api",
  "tavily-api",
  "perplexity-api",
  "gemini-search",
  "searxng",
]);
export type WebSearchProviderId = z.infer<typeof WebSearchProviderIdSchema>;

export const WebSearchSettingsSchema = z
  .object({
    provider: WebSearchProviderIdSchema,
    searxngBaseUrl: NullableStringSchema,
    braveApiKey: NullableStringSchema,
    tavilyApiKey: NullableStringSchema,
    perplexityApiKey: NullableStringSchema,
    geminiApiKey: NullableStringSchema,
    updatedAt: Iso8601Schema,
  })
  .strict();
export type WebSearchSettings = z.infer<typeof WebSearchSettingsSchema>;

export const WebSearchProviderDescriptorSchema = z
  .object({
    id: WebSearchProviderIdSchema,
    label: z.string().trim().min(1),
    description: z.string(),
    requiresBaseUrl: z.boolean(),
    requiresApiKey: z.boolean(),
  })
  .strict();
export type WebSearchProviderDescriptor = z.infer<typeof WebSearchProviderDescriptorSchema>;

export const WebSearchSettingsResponseSchema = z
  .object({
    settings: WebSearchSettingsSchema,
    providers: z.array(WebSearchProviderDescriptorSchema),
  })
  .strict();
export type WebSearchSettingsResponse = z.infer<typeof WebSearchSettingsResponseSchema>;

export const UpdateWebSearchSettingsSchema = z
  .object({
    provider: WebSearchProviderIdSchema.optional(),
    searxngBaseUrl: NullableStringSchema.optional(),
    braveApiKey: NullableStringSchema.optional(),
    tavilyApiKey: NullableStringSchema.optional(),
    perplexityApiKey: NullableStringSchema.optional(),
    geminiApiKey: NullableStringSchema.optional(),
  })
  .strict();
export type UpdateWebSearchSettings = z.infer<typeof UpdateWebSearchSettingsSchema>;

export const WebSearchTestRequestSchema = UpdateWebSearchSettingsSchema.extend({
  query: z.string().trim().optional(),
}).strict();
export type WebSearchTestRequest = z.infer<typeof WebSearchTestRequestSchema>;

export const WebSearchSampleSchema = z
  .object({
    title: z.string(),
    url: z.string(),
  })
  .strict();
export type WebSearchSample = z.infer<typeof WebSearchSampleSchema>;

export const WebSearchTestResultSchema = z
  .object({
    ok: z.boolean(),
    provider: WebSearchProviderIdSchema,
    query: z.string(),
    resultCount: z.number().int().nonnegative(),
    sample: WebSearchSampleSchema.nullable(),
    error: z.string().optional(),
  })
  .strict();
export type WebSearchTestResult = z.infer<typeof WebSearchTestResultSchema>;
