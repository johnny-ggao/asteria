/**
 * mcpServers — typed API wrapper for /v1/mcp/servers.
 * DTOs sourced exclusively from @vulture/protocol/src/v1/mcpServer.
 * PATTERN: mirrors apps/desktop-ui/src/api/mcpServers.ts (thin wrapper, no local types).
 */
import type {
  McpServer,
} from "@vulture/protocol/src/v1/mcpServer";
import type { ApiClient } from "../runtime/apiClient";

export type { McpServer };

export const mcpServersApi = {
  list: async (client: ApiClient): Promise<McpServer[]> =>
    (await client.get<{ items: McpServer[] }>("/v1/mcp/servers")).items,
  reconnect: (client: ApiClient, id: string): Promise<McpServer> =>
    client.post<McpServer>(`/v1/mcp/servers/${encodeURIComponent(id)}/reconnect`, {}),
};
