import type {
  RunLogStatusFilter,
  RunLogsListResponse,
  RunTraceResponse,
} from "@vulture/protocol/src/v1/runDiagnostics";
import type { ApiClient } from "../runtime/apiClient";

export type {
  RunDto,
  RunLogStatusFilter,
  RunLogSummaryDto,
  RunLogsListResponse,
  RunTraceEventDto,
  RunTraceResponse,
  RunStatus,
} from "@vulture/protocol/src/v1/runDiagnostics";

export interface ListRunLogsQuery {
  status?: RunLogStatusFilter;
  agentId?: string;
  limit?: number;
  offset?: number;
}

export const runLogsApi = {
  list: async (client: ApiClient, query: ListRunLogsQuery = {}) => {
    const params = new URLSearchParams();
    if (query.status) {params.set("status", query.status);}
    if (query.agentId) {params.set("agentId", query.agentId);}
    if (query.limit !== undefined) {params.set("limit", String(query.limit));}
    if (query.offset !== undefined) {params.set("offset", String(query.offset));}
    const suffix = params.toString() ? `?${params.toString()}` : "";
    return client.get<RunLogsListResponse>(`/v1/run-logs${suffix}`);
  },

  trace: (client: ApiClient, runId: string) => {
    const encodedId = encodeURIComponent(runId);
    return client.get<RunTraceResponse>(`/v1/workflows/${encodedId}/trace`);
  },
};
