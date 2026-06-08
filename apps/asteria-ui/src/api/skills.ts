import {
  InstallJobEventSchema,
  type ImportSkillCatalogRequest,
  type InstallFromGithubRequest,
  type InstallFromUrlRequest,
  type InstallJobEvent,
  type InstallJobResponse,
  type SkillCatalogEntry,
  type SkillCatalogResponse,
  type SkillCategoriesResponse,
  type SkillDispatchRequest,
  type SkillDispatchResponse,
  type SkillListItem,
  type SkillListResponse,
  type SkillSource,
} from "@vulture/protocol/src/v1/skill";
import { sseStream } from "../runtime/sse";
import type { ApiClient } from "../runtime/apiClient";

export type {
  ImportSkillCatalogRequest as ImportSkillCatalogInput,
  InstallFromGithubRequest,
  InstallFromUrlRequest,
  InstallJobEvent,
  InstallJobResponse,
  SkillCatalogEntry,
  SkillCatalogResponse,
  SkillCatalogSource,
  SkillCategoriesResponse,
  SkillCategoryCount,
  SkillDispatchRequest,
  SkillDispatchResponse,
  SkillLifecycleStatus,
  SkillListItem,
  SkillListResponse,
  SkillSource,
} from "@vulture/protocol/src/v1/skill";

export interface SkillDetail extends SkillListItem {
  /** Full SKILL.md content (≤256KB). */
  body: string;
}

function skillsListPath(opts?: { agentId?: string; category?: string }): string {
  const params = new URLSearchParams();
  if (opts?.agentId) {params.set("agentId", opts.agentId);}
  if (opts?.category) {params.set("category", opts.category);}
  const q = params.toString();
  return q ? `/v1/skills?${q}` : "/v1/skills";
}

export const skillsApi = {
  list: (client: ApiClient, opts?: { agentId?: string; category?: string }) =>
    client.get<SkillListResponse>(skillsListPath(opts)),

  detail: (client: ApiClient, source: SkillSource, name: string) =>
    client.get<SkillDetail>(
      `/v1/skills/${encodeURIComponent(source)}/${encodeURIComponent(name)}`,
    ),

  dispatch: (client: ApiClient, body: SkillDispatchRequest) =>
    client.post<SkillDispatchResponse>("/v1/skills/dispatch", body),

  listCatalog: (client: ApiClient) =>
    client.get<SkillCatalogResponse>("/v1/skill-catalog"),

  listCatalogCategories: (client: ApiClient) =>
    client.get<SkillCategoriesResponse>("/v1/skill-catalog/categories"),

  importCatalogPackage: (client: ApiClient, input: ImportSkillCatalogRequest) =>
    client.post<SkillCatalogEntry>("/v1/skill-catalog/import", input),

  uploadCatalogZip: (client: ApiClient, file: File, name: string) => {
    const form = new FormData();
    form.append("file", file);
    form.append("name", name);
    return client.postForm<SkillCatalogEntry>("/v1/skill-catalog/upload", form);
  },

  installFromUrl: (client: ApiClient, body: InstallFromUrlRequest) =>
    client.post<InstallJobResponse | SkillCatalogEntry>(
      "/v1/skill-catalog/install-from-url",
      body,
    ),

  installFromGithub: (client: ApiClient, body: InstallFromGithubRequest) =>
    client.post<InstallJobResponse | SkillCatalogEntry>(
      "/v1/skill-catalog/install-from-github",
      body,
    ),

  cancelInstallJob: (client: ApiClient, jobId: string) =>
    client.post<void>(
      `/v1/skill-catalog/install-jobs/${encodeURIComponent(jobId)}/cancel`,
      {},
    ),

  async *streamInstallJobEvents(
    client: ApiClient,
    jobId: string,
    signal: AbortSignal,
  ): AsyncGenerator<InstallJobEvent, void, unknown> {
    for await (const frame of sseStream({
      url: `${client.base}/v1/skill-catalog/install-jobs/${encodeURIComponent(jobId)}/events`,
      token: client.token,
      signal,
    })) {
      if (!frame.data.trim()) {continue;}
      const parsed = InstallJobEventSchema.safeParse(JSON.parse(frame.data));
      if (!parsed.success) {
        throw new Error("安装任务事件格式无效", { cause: parsed.error });
      }
      yield parsed.data;
    }
  },

  installCatalogEntry: (client: ApiClient, name: string) =>
    client.post<SkillCatalogEntry>(
      `/v1/skill-catalog/${encodeURIComponent(name)}/install`,
      {},
    ),

  uninstallCatalogEntry: (client: ApiClient, name: string) =>
    client.post<void>(
      `/v1/skill-catalog/${encodeURIComponent(name)}/uninstall`,
      {},
    ),

  updateCatalog: (client: ApiClient) =>
    client.post<SkillCatalogResponse>("/v1/skill-catalog/update-all", {}),
};
