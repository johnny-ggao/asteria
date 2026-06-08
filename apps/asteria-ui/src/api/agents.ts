/**
 * agents — typed API wrapper for /v1/agents.
 * DTOs sourced exclusively from @vulture/protocol/src/v1/agent.
 * PATTERN: mirrors apps/desktop-ui/src/api/agents.ts (READ subset only —
 * write ops save/update/delete/setFile are OQ-6 deferred, intentionally absent).
 */
import type {
  AgentDto,
  AgentListResponse,
  AgentCoreFilesResponse,
  AgentCoreFileResponse,
  SaveAgentRequest,
  PutAgentCoreFileRequest,
} from "@vulture/protocol/src/v1/agent";
import type { ApiClient } from "../runtime/apiClient";

export type { AgentDto, AgentCoreFilesResponse, AgentCoreFileResponse, SaveAgentRequest, PutAgentCoreFileRequest };

export const agentsApi = {
  list: async (client: ApiClient): Promise<AgentDto[]> =>
    (await client.get<AgentListResponse>("/v1/agents")).items,
  get: (client: ApiClient, id: string): Promise<AgentDto> =>
    client.get<AgentDto>(`/v1/agents/${encodeURIComponent(id)}`),
  listFiles: (client: ApiClient, id: string): Promise<AgentCoreFilesResponse> =>
    client.get<AgentCoreFilesResponse>(`/v1/agents/${encodeURIComponent(id)}/files`),
  getFile: (client: ApiClient, id: string, name: string): Promise<AgentCoreFileResponse> =>
    client.get<AgentCoreFileResponse>(
      `/v1/agents/${encodeURIComponent(id)}/files/${encodeURIComponent(name)}`,
    ),
  save: (client: ApiClient, id: string, dto: SaveAgentRequest): Promise<AgentDto> =>
    client.patch<AgentDto>(`/v1/agents/${encodeURIComponent(id)}`, dto),
  create: (client: ApiClient, dto: SaveAgentRequest): Promise<AgentDto> =>
    client.post<AgentDto>("/v1/agents", dto),
  putFile: (client: ApiClient, id: string, name: string, content: string): Promise<AgentCoreFileResponse> =>
    client.put<AgentCoreFileResponse>(
      `/v1/agents/${encodeURIComponent(id)}/files/${encodeURIComponent(name)}`,
      { content } as PutAgentCoreFileRequest,
    ),
};
