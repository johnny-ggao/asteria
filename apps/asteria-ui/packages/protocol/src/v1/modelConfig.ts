import { z } from "zod";

const NonEmptyIdSchema = z.string().trim().min(1);

/**
 * Connection kind — the discriminator that selects which pydantic-ai native
 * Model/Provider class backs a connection. Values align 1:1 with the backend
 * `kind → (Model, Provider)` map (see ADR-0004). `openai-compatible` is the
 * open path for qwen / DeepSeek / any OpenAI-protocol endpoint via base_url.
 */
export const ConnectionKindSchema = z.enum([
  "anthropic",
  "google",
  "openai-chat",
  "openai-responses",
  "openai-compatible",
]);
export type ConnectionKind = z.infer<typeof ConnectionKindSchema>;

/**
 * Auth mode — how an auth profile authenticates. `api-key` injects the
 * provider api_key; `chatgpt-oauth` injects a bearer token via a custom httpx
 * client (ChatGPT/Codex). See CONTEXT.md "Model connection".
 */
export const AuthModeSchema = z.enum(["api-key", "chatgpt-oauth"]);
export type AuthMode = z.infer<typeof AuthModeSchema>;

export const ModelInputTypeSchema = z.enum(["text", "image", "audio", "video", "document"]);
export type ModelInputType = z.infer<typeof ModelInputTypeSchema>;

export const ModelOutputTypeSchema = z.enum(["text", "image", "audio"]);
export type ModelOutputType = z.infer<typeof ModelOutputTypeSchema>;

export const ModelCatalogEntrySchema = z
  .object({
    id: NonEmptyIdSchema,
    modelRef: NonEmptyIdSchema,
    name: z.string().trim().min(1),
    reasoning: z.boolean(),
    input: z.array(ModelInputTypeSchema),
    contextWindow: z.number().int().positive().optional(),
    maxTokens: z.number().int().positive().optional(),
    capabilities: z
      .object({
        tools: z.boolean(),
        structuredOutput: z.boolean(),
        output: z.array(ModelOutputTypeSchema),
      })
      .strict()
      .optional(),
    thinking: z
      .object({
        minBudgetTokens: z.number().int().nonnegative(),
        maxBudgetTokens: z.number().int().positive(),
        defaultBudgetTokens: z.number().int().positive(),
      })
      .strict()
      .optional(),
    tags: z.array(z.string().trim().min(1)).optional(),
  })
  .strict();
export type ModelCatalogEntry = z.infer<typeof ModelCatalogEntrySchema>;

export const AuthProfileStatusSchema = z.enum([
  "configured",
  "missing",
  "expired",
  "error",
  "unsupported",
]);
export type AuthProfileStatus = z.infer<typeof AuthProfileStatusSchema>;

/**
 * Auth profile view — one credential slot on a connection. Carries NO secret
 * value, ever (only existence + status metadata).
 */
export const AuthProfileSchema = z
  .object({
    id: NonEmptyIdSchema,
    connectionId: NonEmptyIdSchema,
    mode: AuthModeSchema,
    label: z.string().trim().min(1),
    status: AuthProfileStatusSchema,
    email: z.string().trim().min(1).optional(),
    expiresAt: z.number().int().optional(),
    message: z.string().trim().min(1).optional(),
  })
  .strict();
export type AuthProfile = z.infer<typeof AuthProfileSchema>;

/**
 * Connection — a user-configured source for reaching one or more models. The
 * single top-level concept (ADR-0004): first-class providers and third-party
 * OpenAI-compatible endpoints differ only by `kind`. Preset ids are
 * `openai`/`anthropic`/`google`; user-created connections use a `custom:` id.
 */
export const ConnectionSchema = z
  .object({
    id: NonEmptyIdSchema,
    name: z.string().trim().min(1),
    kind: ConnectionKindSchema,
    baseUrl: z.string().trim().min(1).nullable().optional(),
    models: z.array(ModelCatalogEntrySchema),
    authProfiles: z.array(AuthProfileSchema),
    authOrder: z.array(NonEmptyIdSchema),
    enabled: z.boolean(),
  })
  .strict();
export type Connection = z.infer<typeof ConnectionSchema>;

export const ModelSettingsResponseSchema = z
  .object({
    // ADR-0008: no global default model — a run's model is the conversation's
    // sticky override or the agent's model, so this surface lists connections only.
    connections: z.array(ConnectionSchema),
  })
  .strict();
export type ModelSettingsResponse = z.infer<typeof ModelSettingsResponseSchema>;

/**
 * Custom connection ids are namespaced under `custom:` so they never collide
 * with preset catalog ids (openai / anthropic / google).
 */
const PRESET_CONNECTION_IDS = ["openai", "anthropic", "google"] as const;
export const CustomConnectionIdSchema = z
  .string()
  .trim()
  .min(1)
  .refine((val) => val.startsWith("custom:") && val.length > "custom:".length, {
    message: 'Custom connection id must start with "custom:" followed by a non-empty suffix',
  })
  .refine(
    (val) => !PRESET_CONNECTION_IDS.includes(val as (typeof PRESET_CONNECTION_IDS)[number]),
    { message: "Custom connection id must not collide with preset ids (openai, anthropic, google)" },
  );
export type CustomConnectionId = z.infer<typeof CustomConnectionIdSchema>;

/**
 * Create a user-defined connection. Only `openai-compatible` is creatable by
 * users (preset providers are seeded by the backend). `models` is a list of
 * user-entered model ids — no live `/v1/models` fetch (ADR-0004, Q6).
 */
export const CreateConnectionSchema = z
  .object({
    name: z.string().trim().min(1),
    kind: z.literal("openai-compatible"),
    baseUrl: z.string().url({ message: "baseUrl must be a valid URL" }),
    models: z.array(z.string().trim().min(1)).optional(),
  })
  .strict();
export type CreateConnection = z.infer<typeof CreateConnectionSchema>;

export const UpdateConnectionSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    baseUrl: z.string().url({ message: "baseUrl must be a valid URL" }).nullable().optional(),
    enabled: z.boolean().optional(),
    models: z.array(z.string().trim().min(1)).optional(),
  })
  .strict();
export type UpdateConnection = z.infer<typeof UpdateConnectionSchema>;

/** Save an api-key credential onto a connection's api-key auth profile. */
export const SaveConnectionCredentialSchema = z
  .object({
    apiKey: z
      .string()
      .trim()
      .min(1)
      // API keys are ASCII (sk-..., base64/hex). Reject pasted Chinese / full-width
      // chars up front — a non-ASCII key would otherwise crash Authorization header
      // encoding on the backend ('ascii' codec UnicodeEncodeError).
      .refine((value) => !/[^\x00-\x7F]/.test(value), {
        message: "API Key 含非法字符(仅允许 ASCII)",
      }),
  })
  .strict();
export type SaveConnectionCredential = z.infer<typeof SaveConnectionCredentialSchema>;

/**
 * ChatGPT/Codex OAuth token handoff: the Rust shell runs the browser+PKCE flow
 * and POSTs the resulting token here for the backend to persist (ADR-0005). No
 * value is ever logged.
 */
export const ConnectionOAuthTokenSchema = z
  .object({
    accessToken: z.string().trim().min(1),
    refreshToken: z.string().trim().min(1),
    idToken: z.string().trim().min(1).optional(),
    accountId: z.string().trim().min(1).optional(),
    email: z.string().trim().min(1).optional(),
    expiresAt: z.number().int(),
  })
  .strict();
export type ConnectionOAuthToken = z.infer<typeof ConnectionOAuthTokenSchema>;

export const UpdateAuthOrderSchema = z
  .object({
    connectionId: NonEmptyIdSchema,
    authOrder: z.array(NonEmptyIdSchema),
  })
  .strict();
export type UpdateAuthOrder = z.infer<typeof UpdateAuthOrderSchema>;

export const ModelTestRequestSchema = z
  .object({
    modelRef: NonEmptyIdSchema,
  })
  .strict();
export type ModelTestRequest = z.infer<typeof ModelTestRequestSchema>;

export const ModelTestResultSchema = z
  .object({
    ok: z.boolean(),
    connectionId: NonEmptyIdSchema.optional(),
    model: NonEmptyIdSchema,
    profileId: NonEmptyIdSchema.optional(),
    message: z.string().trim().min(1),
  })
  .strict();
export type ModelTestResult = z.infer<typeof ModelTestResultSchema>;

export interface ParsedModelRef {
  raw: string;
  modelRef: string;
  provider: string;
  model: string;
  profileId?: string;
  explicitProfile: boolean;
}

const DATE_MODEL_SUFFIX_RE = /^\d{8}$/;
const LOCAL_QUANT_MODEL_SUFFIX_RE = /^q\d+(?:_\d+)?$/i;

export function parseModelRefWithProfile(
  raw: string,
  defaultProvider = "openai",
): ParsedModelRef | null {
  const value = raw.trim();
  const fallbackProvider = defaultProvider.trim();
  if (!value || !fallbackProvider) {return null;}

  const slashIndex = value.indexOf("/");
  const provider = slashIndex === -1 ? fallbackProvider : value.slice(0, slashIndex).trim();
  const modelAndProfile = slashIndex === -1 ? value : value.slice(slashIndex + 1).trim();
  if (!provider || !modelAndProfile || modelAndProfile.includes("/")) {return null;}

  const atParts = modelAndProfile.split("@");
  if (atParts.some((part) => part.length === 0)) {return null;}

  let model = modelAndProfile;
  let profileId: string | null = null;
  let explicitProfile = false;

  if (atParts.length >= 3) {
    profileId = atParts.at(-1) ?? null;
    model = atParts.slice(0, -1).join("@");
    explicitProfile = true;
  } else if (atParts.length === 2 && !isKnownModelSuffix(atParts[1] ?? "")) {
    [model, profileId] = atParts as [string, string];
    explicitProfile = true;
  }

  if (!model || (explicitProfile && !profileId)) {return null;}

  const modelRef = `${provider}/${model}`;
  if (
    !NonEmptyIdSchema.safeParse(provider).success ||
    !NonEmptyIdSchema.safeParse(model).success ||
    !NonEmptyIdSchema.safeParse(modelRef).success ||
    (profileId !== null && !NonEmptyIdSchema.safeParse(profileId).success)
  ) {
    return null;
  }

  const parsed: ParsedModelRef = {
    raw: value,
    modelRef,
    provider,
    model,
    explicitProfile,
  };
  if (profileId !== null) {parsed.profileId = profileId;}
  return parsed;
}

function isKnownModelSuffix(suffix: string): boolean {
  return DATE_MODEL_SUFFIX_RE.test(suffix) || LOCAL_QUANT_MODEL_SUFFIX_RE.test(suffix);
}
