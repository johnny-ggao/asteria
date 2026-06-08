export type ProjectId = string;

export interface FileNodeData {
  type: "dir" | "file";
  name: string;
  ext?: string;
  meta?: string;
  children?: FileNodeData[];
  open?: boolean;
  count?: number;
  acc?: boolean;
  absPath?: string;
}

export interface FileContent {
  ext: string;
  lang: string;
  path: string;
  size: string;
  lines: number | "—";
  body: string;
}

export type FilePreviewState =
  | { kind: "ready"; content: FileContent }
  | {
      kind: "unsupported";
      reason: "binary" | "too-large" | "read-failed";
      path: string;
      ext: string;
    };
