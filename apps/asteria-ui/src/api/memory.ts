import type {
  CreateMemoryEntryRequest,
  MemoryDeleteResponse,
  MemoryEntry,
  MemoryExportResponse,
  MemoryManagementListResponse,
  MemoryReviewDecisionRequest,
  MemoryReviewDecisionResponse,
  MemoryReviewQueueEntry,
  MemoryReviewQueueListResponse,
  MemoryReviewStatus,
  MemorySettings,
  UpdateMemorySettingsRequest,
} from "@vulture/protocol/src/v1/memory";
import type { ApiClient } from "../runtime/apiClient";

export type {
  CreateMemoryEntryRequest,
  MemoryDeleteResponse,
  MemoryEntry,
  MemoryExportResponse,
  MemoryReviewDecisionRequest,
  MemoryReviewDecisionResponse,
  MemoryReviewQueueEntry,
  MemoryReviewStatus,
  MemorySettings,
  UpdateMemorySettingsRequest,
} from "@vulture/protocol/src/v1/memory";

function buildOwnerQuery(filters: {
  scope?: string;
  key?: string;
  userId?: string | null;
  agentId?: string | null;
  conversationId?: string | null;
  workspaceId?: string | null;
}) {
  const params = new URLSearchParams();
  if (filters.scope) {params.set("scope", filters.scope);}
  if (filters.key) {params.set("key", filters.key);}
  if (filters.userId) {params.set("userId", filters.userId);}
  if (filters.agentId) {params.set("agentId", filters.agentId);}
  if (filters.conversationId) {params.set("conversationId", filters.conversationId);}
  if (filters.workspaceId) {params.set("workspaceId", filters.workspaceId);}
  const qs = params.toString();
  return qs.length > 0 ? `?${qs}` : "";
}

export const memoryApi = {
  list: async (
    client: ApiClient,
    filters: {
      scope?: string;
      userId?: string | null;
      agentId?: string | null;
      conversationId?: string | null;
      workspaceId?: string | null;
    } = {},
  ): Promise<MemoryEntry[]> =>
    (await client.get<MemoryManagementListResponse>(`/v1/memory${buildOwnerQuery(filters)}`)).items,

  getById: (client: ApiClient, id: string) =>
    client.get<MemoryEntry>(`/v1/memory/${encodeURIComponent(id)}`),

  getByKey: (
    client: ApiClient,
    filters: {
      scope: string;
      key: string;
      userId?: string | null;
      agentId?: string | null;
      conversationId?: string | null;
      workspaceId?: string | null;
    },
  ) => client.get<MemoryEntry>(`/v1/memory/by-key${buildOwnerQuery(filters)}`),

  create: (client: ApiClient, body: CreateMemoryEntryRequest) =>
    client.post<MemoryEntry>("/v1/memory", body),

  delete: (client: ApiClient, id: string) =>
    client.delete<MemoryDeleteResponse>(`/v1/memory/${encodeURIComponent(id)}`),

  exportAll: async (
    client: ApiClient,
    filters: {
      scope?: string;
      userId?: string | null;
      agentId?: string | null;
      conversationId?: string | null;
      workspaceId?: string | null;
    } = {},
  ) => client.get<MemoryExportResponse>(`/v1/memory/export${buildOwnerQuery(filters)}`),

  listReviewQueue: async (
    client: ApiClient,
    status: MemoryReviewStatus | null = "pending",
  ): Promise<MemoryReviewQueueEntry[]> => {
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    return (await client.get<MemoryReviewQueueListResponse>(`/v1/memory/review-queue${qs}`)).items;
  },

  approveReview: (
    client: ApiClient,
    id: string,
    body: MemoryReviewDecisionRequest = {},
  ) =>
    client.post<MemoryReviewDecisionResponse>(
      `/v1/memory/review-queue/${encodeURIComponent(id)}/approve`,
      body,
    ),

  rejectReview: (
    client: ApiClient,
    id: string,
    body: MemoryReviewDecisionRequest = {},
  ) =>
    client.post<MemoryReviewDecisionResponse>(
      `/v1/memory/review-queue/${encodeURIComponent(id)}/reject`,
      body,
    ),

  getSettings: (client: ApiClient) =>
    client.get<MemorySettings>("/v1/memory/settings"),

  updateSettings: (client: ApiClient, body: UpdateMemorySettingsRequest) =>
    client.patch<MemorySettings>("/v1/memory/settings", body),
};
