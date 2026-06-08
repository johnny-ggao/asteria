import { invoke } from "@tauri-apps/api/core";
import type { FileContent, FileNodeData, FilePreviewState } from "./types";

interface FileNodeDto {
  type: "dir" | "file";
  name: string;
  ext?: string;
  meta?: string;
  children?: FileNodeDto[];
  count?: number;
  absPath?: string;
}

interface FsListResponse {
  nodes: FileNodeDto[];
  truncated: boolean;
  rootLabel: string;
}

interface FsReadTextResponse {
  kind: "ready" | "unsupported";
  body?: string | null;
  reason?: "binary" | "too-large" | "read-failed" | null;
  sizeBytes: number;
  lines?: number | null;
  ext: string;
}

function mapNode(dto: FileNodeDto): FileNodeData {
  return {
    type: dto.type,
    name: dto.name,
    ext: dto.ext,
    meta: dto.meta,
    children: dto.children?.map(mapNode),
    count: dto.count,
    absPath: dto.absPath,
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function extToLang(ext: string): string {
  return (ext || "").toLowerCase();
}

export async function listProjectTree(absRoot: string): Promise<{
  nodes: FileNodeData[];
  truncated: boolean;
  rootLabel: string;
  loadFailed: boolean;
}> {
  try {
    const response = await invoke<FsListResponse>("fs_list", { absRoot });
    return {
      nodes: response.nodes.map(mapNode),
      truncated: response.truncated,
      rootLabel: response.rootLabel,
      loadFailed: false,
    };
  } catch (e) {
    console.error("[fsApi] fs_list failed:", e);
    return {
      nodes: [],
      truncated: false,
      rootLabel: "",
      loadFailed: true,
    };
  }
}

export async function readFileText(absPath: string): Promise<FilePreviewState> {
  try {
    const response = await invoke<FsReadTextResponse>("fs_read_text", { absPath });

    if (response.kind === "ready" && response.body != null) {
      const content: FileContent = {
        ext: response.ext,
        lang: extToLang(response.ext),
        path: absPath,
        size: formatBytes(response.sizeBytes),
        lines: response.lines ?? "—",
        body: response.body,
      };
      return { kind: "ready", content };
    }

    return {
      kind: "unsupported",
      reason: response.reason ?? "read-failed",
      path: absPath,
      ext: response.ext ?? "",
    };
  } catch (e) {
    console.error("[fsApi] fs_read_text failed:", e);
    return {
      kind: "unsupported",
      reason: "read-failed",
      path: absPath,
      ext: "",
    };
  }
}
