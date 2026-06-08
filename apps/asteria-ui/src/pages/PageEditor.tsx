/**
 * PageEditor — renders PageAgents + EditorModal overlay.
 * Per design: editor route shows agents list + editor modal layered on top.
 *
 * OQ-A = A1: receives agentId from App hash router and threads it to EditorModal.
 * null agentId = new-agent semantics (EditorModal falls back to DEMO defaults).
 */

import { useRef } from "react";
import type { NavId } from "../shell/Sidebar";
import { EditorModal } from "./agents/EditorModal";
import { PageAgents } from "./PageAgents";

interface PageEditorProps {
  onNav: (id: NavId | "settings") => void;
  agentId: string | null;
}

export function PageEditor({ onNav, agentId }: PageEditorProps) {
  // R-4 选项 A: hash-routed entry has no explicit trigger button; ref stays null
  // and Modal host falls back to `prevActive` (PageAgents card under focus before open).
  const editorTriggerRef = useRef<HTMLElement>(null);
  return (
    <>
      <PageAgents onNav={onNav} />
      <EditorModal onNav={onNav} agentId={agentId} triggerRef={editorTriggerRef} />
    </>
  );
}
