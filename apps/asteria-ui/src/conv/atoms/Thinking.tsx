/**
 * Thinking — collapsible reasoning block.
 *
 * Design source: .design-handoff/project/shared/conv-atoms.jsx:57-70 (Thinking)
 *                .design-handoff/project/shared/conv-extra.css:138-167 (.msg-thinking family)
 *
 * Behaviour (CONV-05 second half):
 *  - Head row (icon + summary + optional meta + chev) toggles body open/closed.
 *  - Body slot accepts arbitrary ReactNode (text, citations, nested elements).
 *  - durationMs (optional): renders `· 1.2s` meta segment when provided.
 *  - defaultOpen: parent owns visibility policy (done turn => false; running => true).
 *
 * Patterns:
 *  - useState + useCallback toggle (PlanFold analog).
 *  - Immutable className composition via filter+join.
 *  - Inline SVGs match conv-atoms.jsx Icon.think / Icon.chev shape and stroke.
 *  - role="button" + tabIndex=0 keep the clickable head accessible.
 */

import { useCallback, useState } from "react";
import type { ReactNode } from "react";

export interface ThinkingProps {
  summary: string;
  body: ReactNode;
  durationMs?: number;
  defaultOpen?: boolean;
}

function IconThink(): JSX.Element {
  return (
    <svg
      className="icon-think"
      width="11"
      height="11"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="8" cy="7" r="5" />
      <path d="M6 12.5h4M7 14.5h2" />
    </svg>
  );
}

function IconChev(): JSX.Element {
  return (
    <svg
      className="chev"
      width="10"
      height="10"
      viewBox="0 0 10 10"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 2l3 3-3 3" />
    </svg>
  );
}

export function Thinking({
  summary,
  body,
  durationMs,
  defaultOpen = false,
}: ThinkingProps): JSX.Element {
  const [open, setOpen] = useState<boolean>(defaultOpen);
  const toggle = useCallback(() => setOpen((o) => !o), []);

  const cls = ["msg-thinking", open ? "is-open" : ""].filter(Boolean).join(" ");

  return (
    <div className={cls}>
      <div
        className="msg-thinking-head"
        onClick={toggle}
        role="button"
        tabIndex={0}
      >
        <IconThink />
        <span>{summary}</span>
        {durationMs !== undefined && (
          <span className="msg-thinking-meta">
            · {(durationMs / 1000).toFixed(1)}s
          </span>
        )}
        <IconChev />
      </div>
      <div className="msg-thinking-body">{body}</div>
    </div>
  );
}
