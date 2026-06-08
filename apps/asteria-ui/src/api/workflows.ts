import type {
  CreateWorkflowRequest,
  CreateWorkflowChatResponse,
  WorkflowApprovalDecision,
  WorkflowApprovalRequest,
  WorkflowFeedbackDto,
  WorkflowReflectionDto,
  WorkflowRunDto,
  WorkflowRunListResponse,
  WorkflowRunStatus,
  UpdateWorkflowUserFeedbackRequest,
} from "@vulture/protocol/src/v1/workflow";
import type { ApiClient } from "../runtime/apiClient";

export type {
  CreateWorkflowRequest,
  WorkflowApprovalDecision,
  WorkflowApprovalRequest,
  WorkflowFeedbackDto,
  WorkflowReflectionDto,
  WorkflowRunDto,
  WorkflowRunStatus,
  UpdateWorkflowUserFeedbackRequest,
};
export type CreateWorkflowResponse = CreateWorkflowChatResponse;

/**
 * workflowEventsUrl — builds the SSE endpoint URL for a workflow run.
 * GET /v1/workflows/:id/events  (Accept: text/event-stream)
 */
export function workflowEventsUrl(base: string, runId: string): string {
  return `${base}/v1/workflows/${encodeURIComponent(runId)}/events`;
}

export const workflowsApi = {
  create: (client: ApiClient, body: CreateWorkflowRequest) =>
    client.post<CreateWorkflowResponse>("/v1/workflows", body),

  get: (client: ApiClient, workflowRunId: string) =>
    client.get<WorkflowRunDto>(`/v1/workflows/${workflowRunId}`),

  listForConversation: async (
    client: ApiClient,
    conversationId: string,
    filter: { status?: WorkflowRunStatus | "active" } = {},
  ) => {
    const query = filter.status ? `?status=${encodeURIComponent(filter.status)}` : "";
    return (
      await client.get<WorkflowRunListResponse>(
        `/v1/conversations/${conversationId}/workflows${query}`,
      )
    ).items;
  },

  cancel: (client: ApiClient, workflowRunId: string) =>
    client.post<WorkflowRunDto>(`/v1/workflows/${workflowRunId}/cancel`, {}),

  approve: (client: ApiClient, workflowRunId: string, body: WorkflowApprovalRequest) =>
    client.post<WorkflowRunDto>(`/v1/workflows/${workflowRunId}/approve`, body),

  getFeedback: (client: ApiClient, workflowRunId: string) =>
    client.get<WorkflowFeedbackDto>(`/v1/workflows/${workflowRunId}/feedback`),

  getReflection: (client: ApiClient, workflowRunId: string) =>
    client.get<WorkflowReflectionDto>(`/v1/workflows/${workflowRunId}/reflection`),

  submitUserFeedback: (
    client: ApiClient,
    workflowRunId: string,
    body: UpdateWorkflowUserFeedbackRequest,
  ) =>
    client.post<WorkflowFeedbackDto>(
      `/v1/workflows/${workflowRunId}/user-feedback`,
      body,
    ),
};
