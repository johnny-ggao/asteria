import type {
  ActiveSkillPinRequest,
  ActiveSkillPinResponse,
  ConversationContextResponse,
  ConversationDto,
  ConversationListItemDto,
  ConversationListResponse,
  CreateConversationRequest,
  MessageListResponse,
  UpdateConversationRequest,
} from "@vulture/protocol/src/v1/conversation";
import type { ApiClient, RequestOptions } from "../runtime/apiClient";

export type {
  ConversationContextResponse,
  ConversationDto,
  ConversationListItemDto,
  ConversationPermissionMode,
  CreateConversationRequest,
  MessageAttachmentDto,
  MessageDto,
  UpdateConversationRequest,
} from "@vulture/protocol/src/v1/conversation";

export const conversationsApi = {
  list: async (client: ApiClient, filter?: { agentId?: string }): Promise<ConversationListItemDto[]> => {
    const path = filter?.agentId
      ? `/v1/conversations?agentId=${encodeURIComponent(filter.agentId)}`
      : "/v1/conversations";
    return (await client.get<ConversationListResponse>(path)).items;
  },

  create: (
    client: ApiClient,
    body: CreateConversationRequest,
    opts?: RequestOptions,
  ) => client.post<ConversationDto>("/v1/conversations", body, opts),

  get: (client: ApiClient, id: string) =>
    client.get<ConversationDto>(`/v1/conversations/${id}`),

  update: (client: ApiClient, id: string, body: UpdateConversationRequest) =>
    client.patch<ConversationDto>(`/v1/conversations/${id}`, body),

  listMessages: async (client: ApiClient, id: string, afterMessageId?: string) => {
    const path = afterMessageId
      ? `/v1/conversations/${id}/messages?afterMessageId=${encodeURIComponent(afterMessageId)}`
      : `/v1/conversations/${id}/messages`;
    return (await client.get<MessageListResponse>(path)).items;
  },

  context: (client: ApiClient, id: string) =>
    client.get<ConversationContextResponse>(`/v1/conversations/${id}/context`),

  delete: (client: ApiClient, id: string) =>
    client.delete(`/v1/conversations/${id}`),

  getActiveSkill: (client: ApiClient, id: string) =>
    client.get<ActiveSkillPinResponse>(`/v1/conversations/${id}/active-skill`),

  setActiveSkill: (client: ApiClient, id: string, body: ActiveSkillPinRequest) =>
    client.post<ActiveSkillPinResponse>(
      `/v1/conversations/${id}/active-skill`,
      body,
    ),
};
