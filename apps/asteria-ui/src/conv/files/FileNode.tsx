import { useCallback, useState } from "react";

import type { FileNodeData } from "./types";

export interface FileNodeProps {
  node: FileNodeData;
  depth: number;
  onOpen: (node: FileNodeData) => void;
}

export function FileNode({ node, depth, onOpen }: FileNodeProps): JSX.Element {
  const [open, setOpen] = useState<boolean>(node.open ?? false);

  const handleDirClick = useCallback(() => {
    if (node.children) {
      setOpen((o) => !o);
    }
  }, [node.children]);

  const handleFileClick = useCallback(() => {
    onOpen(node);
  }, [node, onOpen]);

  if (node.type === "dir") {
    const isOpen = node.children ? open : false;

    return (
      <>
        <div
          className={"fe-row fe-dir" + (isOpen ? " is-open" : "")}
          style={{ paddingLeft: 8 + depth * 12 }}
          onClick={handleDirClick}
        >
          <svg className="fe-chev" width="9" height="9" viewBox="0 0 10 10">
            <path
              d="M3 2l3 3-3 3"
              stroke="currentColor"
              strokeWidth="1.5"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
          <svg
            className="fe-folder"
            width="13"
            height="13"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M2 4.5a1 1 0 0 1 1-1h3l1.5 1.5H13a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" />
          </svg>
          <span className="fe-name">{node.name}</span>
          {!node.children && node.count != null && (
            <span className="fe-count meta-mono">{node.count}</span>
          )}
        </div>
        {isOpen && node.children && node.children.map((c, i) => (
          <FileNode key={i} node={c} depth={depth + 1} onOpen={onOpen} />
        ))}
      </>
    );
  }

  return (
    <div
      className={"fe-row fe-file" + (node.acc ? " is-acc" : "")}
      style={{ paddingLeft: 8 + depth * 12 }}
      onClick={handleFileClick}
    >
      <span className="fe-chev fe-chev-spacer" />
      <span className="fe-ext">{node.ext ?? ""}</span>
      <span className="fe-name">{node.name}</span>
      {node.meta && <span className="fe-meta meta-mono">{node.meta}</span>}
    </div>
  );
}
