/**
 * plugins API — list + enable/disable over /v1/plugins (ADR-0015).
 *
 * Mirrors api/skills.ts: an object module with ApiClient injected per call. The
 * enable/disable endpoints are action routes (no request body) that return the
 * updated Plugin so the caller can commit the authoritative state. `upload`
 * installs a zip bundle (the id comes from the package manifest, so there is no
 * name field) and returns the new plugin's detail; `uninstall` removes it.
 */
import type {
  Plugin,
  PluginDetail,
  PluginListResponse,
} from "@vulture/protocol/src/v1/plugin";
import type { ApiClient } from "../runtime/apiClient";

export const pluginsApi = {
  list: (client: ApiClient) => client.get<PluginListResponse>("/v1/plugins"),

  detail: (client: ApiClient, id: string) =>
    client.get<PluginDetail>(`/v1/plugins/${encodeURIComponent(id)}`),

  enable: (client: ApiClient, id: string) =>
    client.post<Plugin>(`/v1/plugins/${encodeURIComponent(id)}/enable`, {}),

  disable: (client: ApiClient, id: string) =>
    client.post<Plugin>(`/v1/plugins/${encodeURIComponent(id)}/disable`, {}),

  upload: (client: ApiClient, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return client.postForm<PluginDetail>("/v1/plugins/upload", form);
  },

  uninstall: (client: ApiClient, id: string) =>
    client.delete<void>(`/v1/plugins/${encodeURIComponent(id)}`),
};
