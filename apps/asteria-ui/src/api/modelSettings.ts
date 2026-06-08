/**
 * modelSettings — typed API wrapper for /v1/model-settings.
 * DTOs sourced exclusively from @vulture/protocol/src/v1/modelConfig.
 * Per W6-OI-4: Stored API credentials are managed via backend APIs.
 * PATTERN: mirrors apps/desktop-ui/src/api/modelSettings.ts (thin wrapper, subset).
 *
 * D-05 DISPOSITION: The Tauri commands set_model_api_key/clear_model_api_key/set_openai_api_key (apps/desktop-shell/src/state.rs) are RETAINED for now (not deleted) — their secret_store.set/clear bodies are reused by the new shell HTTP handlers (Plan 01), and they may still be invoked by non-Model-Settings code paths; this frontend flow no longer calls them (per D-02, all credential writes go HTTP→backend).
 */
import type {
  ModelSettingsResponse,
  ModelTestRequest,
  ModelTestResult,
  Connection,
  UpdateConnection,
} from "@vulture/protocol/src/v1/modelConfig";
import type { ApiClient } from "../runtime/apiClient";

export type {
  ModelSettingsResponse,
  ModelTestRequest,
  ModelTestResult,
  Connection,
  UpdateConnection,
};

/** Create a user-defined openai-compatible connection (qwen / DeepSeek / any
 * OpenAI-protocol endpoint). Only `models` is a bare id list — no live fetch. */
export interface CreateConnectionInput {
  name: string;
  baseUrl: string;
  models?: string[];
}

export const modelSettingsApi = {
  get: (client: ApiClient): Promise<ModelSettingsResponse> =>
    client.get<ModelSettingsResponse>("/v1/model-settings"),
  test: (client: ApiClient, input: ModelTestRequest): Promise<ModelTestResult> =>
    client.post<ModelTestResult>("/v1/model-settings/test", input),
  // ADR-0004 connection routes: `connectionId` is the connection id (preset
  // connectionId equals the legacy provider id, so callers pass prov.id 1:1).
  saveCredential: (client: ApiClient, connectionId: string, apiKey: string): Promise<void> =>
    client.put<void>(`/v1/model-settings/connections/${connectionId}/credential`, { apiKey }),
  deleteCredential: (client: ApiClient, connectionId: string, profileId: string): Promise<void> =>
    client.delete(`/v1/model-settings/connections/${connectionId}/credential/${profileId}`),
  createConnection: (client: ApiClient, input: CreateConnectionInput): Promise<Connection> =>
    client.post<Connection>("/v1/model-settings/connections", {
      name: input.name,
      kind: "openai-compatible",
      baseUrl: input.baseUrl,
      models: input.models ?? [],
    }),
  // Patch an existing connection. The backend (UpdateConnectionRequest) treats
  // every field as optional — only the keys present in `patch` are written, so
  // callers send just the fields they changed (baseUrl / models / name / enabled).
  updateConnection: (
    client: ApiClient,
    connectionId: string,
    patch: UpdateConnection,
  ): Promise<Connection> =>
    client.patch<Connection>(`/v1/model-settings/connections/${connectionId}`, patch),
  deleteConnection: (client: ApiClient, connectionId: string): Promise<void> =>
    client.delete(`/v1/model-settings/connections/${connectionId}`),
};
