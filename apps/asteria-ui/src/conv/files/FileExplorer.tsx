import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
} from "react";

import { FileNode } from "./FileNode";
import { listProjectTree } from "./fsApi";
import type { FileNodeData } from "./types";

export const DEMO_FILE_TREE_SAMPLES: Record<
  string,
  { label: string; meta: string; tree: FileNodeData[] }
> = {
  "vulture-app": {
    label: "vulture-app",
    meta: "12 个包 · main",
    tree: [
      {
        type: "dir",
        name: "apps",
        open: true,
        children: [
          {
            type: "dir",
            name: "desktop-ui",
            open: true,
            children: [
              {
                type: "dir",
                name: "src",
                open: true,
                children: [
                  { type: "dir", name: "components", open: false, count: 42 },
                  {
                    type: "dir",
                    name: "hooks",
                    open: true,
                    children: [
                      {
                        type: "file",
                        ext: "TS",
                        name: "use-hover-scroll.ts",
                        meta: "18 行",
                      },
                      {
                        type: "file",
                        ext: "TS",
                        name: "use-clipboard.ts",
                        meta: "12 行",
                      },
                    ],
                  },
                  {
                    type: "dir",
                    name: "styles",
                    open: true,
                    children: [
                      {
                        type: "file",
                        ext: "CSS",
                        name: "00-base.css",
                        meta: "142 行",
                        acc: true,
                      },
                      {
                        type: "file",
                        ext: "CSS",
                        name: "03-utilities.css",
                        meta: "67 行",
                      },
                    ],
                  },
                  { type: "file", ext: "TSX", name: "App.tsx", meta: "24 行" },
                  { type: "file", ext: "TS", name: "main.ts", meta: "8 行" },
                ],
              },
              { type: "file", ext: "JSON", name: "package.json", meta: "32 行" },
              { type: "file", ext: "MD", name: "README.md", meta: "46 行" },
            ],
          },
          { type: "dir", name: "web", open: false, count: 18 },
        ],
      },
      { type: "dir", name: "packages", open: false, count: 7 },
      { type: "file", ext: "MD", name: "CLAUDE.md", meta: "项目说明 · 84 行" },
      {
        type: "file",
        ext: "JSON",
        name: "pnpm-workspace.yaml",
        meta: "6 行",
      },
    ],
  },
  "design-system": {
    label: "design-system-v2",
    meta: "4 个目录 · main",
    tree: [
      {
        type: "dir",
        name: "tokens",
        open: true,
        children: [
          { type: "file", ext: "JSON", name: "colors.json", meta: "128 行" },
          { type: "file", ext: "JSON", name: "spacing.json", meta: "24 行" },
          {
            type: "file",
            ext: "JSON",
            name: "typography.json",
            meta: "36 行",
          },
        ],
      },
      { type: "dir", name: "icons", open: false, count: 240 },
      { type: "dir", name: "components", open: false, count: 38 },
      { type: "file", ext: "MD", name: "CHANGELOG.md", meta: "88 行" },
    ],
  },
};

interface TreeViewModel {
  label: string;
  meta: string;
  nodes: FileNodeData[];
  truncated: boolean;
  loadState: "idle" | "loading" | "ready" | "empty" | "failed";
}

const EMPTY_VIEW_MODEL: TreeViewModel = {
  label: "",
  meta: "",
  nodes: [],
  truncated: false,
  loadState: "idle",
};

function basenameOf(absPath: string): string {
  const segs = absPath.split("/").filter(Boolean);
  return segs.length > 0 ? (segs[segs.length - 1] as string) : absPath;
}

function applyDemoSample(project: string): TreeViewModel {
  const sample =
    DEMO_FILE_TREE_SAMPLES[project] ?? DEMO_FILE_TREE_SAMPLES["vulture-app"];
  return {
    label: sample.label,
    meta: sample.meta,
    nodes: sample.tree,
    truncated: false,
    loadState: "ready",
  };
}

export function useFileTree(
  workingDirectory: string | null,
  demoFixture: boolean,
): TreeViewModel {
  const [viewModel, setViewModel] = useState<TreeViewModel>(() => EMPTY_VIEW_MODEL);

  useEffect(() => {
    if (workingDirectory == null) {
      if (demoFixture) {
        setViewModel(applyDemoSample("vulture-app"));
      } else {
        setViewModel(EMPTY_VIEW_MODEL);
      }
      return;
    }

    let cancelled = false;
    const dirLabel = basenameOf(workingDirectory);

    setViewModel({
      label: dirLabel,
      meta: "正在加载…",
      nodes: [],
      truncated: false,
      loadState: "loading",
    });

    void (async () => {
      const result = await listProjectTree(workingDirectory);
      if (cancelled) {
        return;
      }

      if (result.loadFailed) {
        setViewModel({
          label: dirLabel,
          meta: "读取失败",
          nodes: [],
          truncated: false,
          loadState: "failed",
        });
        return;
      }

      if (result.nodes.length === 0) {
        setViewModel({
          label: result.rootLabel || dirLabel,
          meta: "空目录",
          nodes: [],
          truncated: result.truncated,
          loadState: "empty",
        });
        return;
      }

      setViewModel({
        label: result.rootLabel || dirLabel,
        meta: `${result.nodes.length} 个顶层节点`,
        nodes: result.nodes,
        truncated: result.truncated,
        loadState: "ready",
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [workingDirectory, demoFixture]);

  return viewModel;
}

function filterTree(nodes: FileNodeData[], q: string): FileNodeData[] {
  if (!q) {
    return nodes;
  }

  const needle = q.toLowerCase();

  return nodes.reduce<FileNodeData[]>((acc, node) => {
    const nameMatches = node.name.toLowerCase().includes(needle);
    const filteredChildren =
      node.children != null ? filterTree(node.children, q) : undefined;
    const childMatches =
      filteredChildren != null && filteredChildren.length > 0;

    if (!nameMatches && !childMatches) {
      return acc;
    }

    if (node.type === "dir" && childMatches) {
      acc.push({
        ...node,
        open: true,
        children: filteredChildren,
      });
      return acc;
    }

    if (node.type === "dir" && nameMatches) {
      acc.push({
        ...node,
        children: filteredChildren ?? node.children,
      });
      return acc;
    }

    acc.push(node);
    return acc;
  }, []);
}

export interface FileExplorerProps {
  onOpenFile: (node: FileNodeData) => void;
  workingDirectory: string | null;
  /** Pixel-fidelity harness only — demo tree when workingDirectory is null. */
  demoFixture?: boolean;
  /** browse = open preview (default); select = attach file callback. */
  mode?: "browse" | "select";
  onSelectFileForAttach?: (node: FileNodeData) => void;
}

export function FileExplorer({
  onOpenFile,
  workingDirectory,
  demoFixture = false,
  mode = "browse",
  onSelectFileForAttach,
}: FileExplorerProps): JSX.Element {
  const [filter, setFilter] = useState<string>("");
  const viewModel = useFileTree(workingDirectory, demoFixture);

  const handleFilterChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      setFilter(event.target.value);
    },
    [],
  );

  const handleClearFilter = useCallback(() => {
    setFilter("");
  }, []);

  const handleFootNoOp = useCallback(() => {}, []);

  const handleNodeOpen = useCallback(
    (node: FileNodeData) => {
      if (mode === "select" && onSelectFileForAttach != null) {
        onSelectFileForAttach(node);
      } else {
        onOpenFile(node);
      }
    },
    [mode, onSelectFileForAttach, onOpenFile],
  );

  const filteredNodes = useMemo(
    () => filterTree(viewModel.nodes, filter),
    [viewModel.nodes, filter],
  );

  const footMeta = useMemo(() => {
    if (viewModel.loadState === "failed") {
      return "读取失败";
    }
    if (viewModel.loadState === "empty") {
      return "空目录";
    }
    if (viewModel.loadState === "loading") {
      return "正在加载…";
    }
    if (viewModel.truncated) {
      return "已截断(>500 节点)";
    }
    return "已上传 — · 同步 —";
  }, [viewModel.loadState, viewModel.truncated]);

  const headerLabel =
    workingDirectory != null ? basenameOf(workingDirectory) : viewModel.label;

  const showEmpty =
    workingDirectory == null && !demoFixture && viewModel.nodes.length === 0;

  if (showEmpty) {
    return (
      <aside className="conv-rail fe-rail">
        <div className="fe-empty">
          <svg
            width="36"
            height="36"
            viewBox="0 0 36 36"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
          >
            <rect x="6" y="9" width="24" height="20" rx="2" />
            <path d="M6 13h24M11 18h14M11 22h9" />
          </svg>
          <div className="fe-empty-title">未选择工作目录</div>
          <div className="fe-empty-sub">
            请在下方输入框点击「选择工作目录」，选择项目文件夹后此处将展示文件结构，Claude
            可以读/写这些文件。
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside className="conv-rail fe-rail">
      <div className="fe-head">
        <div className="fe-project" title={workingDirectory ?? viewModel.label}>
          <svg
            width="13"
            height="13"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M2 4.5a1 1 0 0 1 1-1h3l1.5 1.5H13a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" />
          </svg>
          <span className="fe-project-name">{headerLabel}</span>
        </div>
        <span className="fe-project-meta meta-mono">{viewModel.meta}</span>
      </div>

      <div className="fe-search">
        <svg
          width="11"
          height="11"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <circle cx="7" cy="7" r="4.5" />
          <path d="M11 11l3 3" />
        </svg>
        <input
          type="text"
          placeholder="搜索文件 / 路径"
          value={filter}
          onChange={handleFilterChange}
        />
        {filter ? (
          <button
            type="button"
            className="fe-search-x"
            onClick={handleClearFilter}
          >
            ✕
          </button>
        ) : null}
      </div>

      <div className="fe-tree">
        {viewModel.loadState === "loading" ? (
          <div className="fe-tree-hint meta-mono">正在加载目录…</div>
        ) : null}
        {viewModel.loadState === "failed" ? (
          <div className="fe-tree-hint">
            <div className="fe-empty-title">无法读取目录</div>
            <div className="fe-empty-sub">
              请确认已选择有效文件夹。若在浏览器预览中打开，请改用桌面应用。
            </div>
          </div>
        ) : null}
        {viewModel.loadState === "empty" ? (
          <div className="fe-tree-hint meta-mono">此目录为空或没有可显示的文件</div>
        ) : null}
        {viewModel.loadState === "ready"
          ? filteredNodes.map((node, index) => (
              <FileNode
                key={index}
                node={node}
                depth={0}
                onOpen={handleNodeOpen}
              />
            ))
          : null}
      </div>

      <div className="fe-foot">
        <button
          type="button"
          className="fe-foot-btn"
          title="刷新"
          onClick={handleFootNoOp}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M14 8a6 6 0 1 1-2-4.5L14 5" />
            <path d="M14 2v3h-3" />
          </svg>
        </button>
        <button
          type="button"
          className="fe-foot-btn"
          title="新建文件"
          onClick={handleFootNoOp}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M9 2H4v12h8V5z" />
            <path d="M9 2v3h3" />
          </svg>
        </button>
        <span className="fe-foot-meta meta-mono">{footMeta}</span>
      </div>
    </aside>
  );
}
