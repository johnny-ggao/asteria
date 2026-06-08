/**
 * Composer — macOS-style message composer for the conv surface (S9).
 *
 * Design source: .design-handoff/project/shared/pages-conv.jsx Composer function
 * + pages.css .composer-wrap / .composer / .composer-bar / .cbtn
 * + conv-extra.css .attached-chip.is-skill / .cbtn-stop
 * + conv-extra-4.css .cbtn.cbtn-project + .cbtn-project-menu + .cppm-*
 *
 * Phase 5 (Plan 07): ModelPicker + AttachMenu + PermPicker + AtFilePicker;
 * `/` keystroke → SlashSkillMenu; `@` keystroke → AtFilePicker; composer-shrink observer.
 */

import { useEffect, useRef, useState } from "react";
import type { ConversationPermissionMode } from "@vulture/protocol/src/v1/conversation";
import type { Connection } from "@vulture/protocol/src/v1/modelConfig";
import { ProjectPickerButton } from "./ProjectPickerButton";
import { SlashSkillMenu } from "./SlashSkillMenu";
import { ModelPicker } from "./ModelPicker";
import { AttachMenu } from "./AttachMenu";
import { PermPicker } from "./PermPicker";
import { AtFilePicker } from "./AtFilePicker";
import type { AgentPickerAgent } from "./AgentPickerButton";
import type { SkillChipData } from "./SkillChip";
import type { FileNodeData } from "../files/types";

// ── Send icon ─────────────────────────────────────────────────────────────────

function SendIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14 2L2 8l5 2m7-8l-7 8m0 0v4" />
    </svg>
  );
}

function StopSquareIcon() {
  return <div className="square" aria-hidden="true" />;
}

function getCaretCoords(textarea: HTMLTextAreaElement | null): { x: number; y: number } | null {
  if (textarea == null) {return null;}
  const rect = textarea.getBoundingClientRect();
  // Anchor popover above textarea: AtFilePicker uses fixed positioning +
  // bottom-anchored offset (viewportHeight - y + 4) so popover floats above
  // caret, never below where composer-bar can clip it (Plan 05-11 Gap 2).
  return { x: rect.left + 8, y: rect.top };
}

// ── Attachment chip data ───────────────────────────────────────────────────────

export interface AttachedChipData {
  kind: "file" | "skill";
  ext?: string;
  name: string;
}

// ── Recent projects (static demo — S11 will wire to real API) ────────────────

export const DEMO_RECENT_PROJECTS = [
  { id: "vulture-app", label: "vulture-app", meta: "12 个包 · main" },
  { id: "my-project", label: "my-project", meta: "3 个包 · dev" },
];

interface AtPickerState {
  open: boolean;
  query: string;
  atIdx: number;
  anchor: { x: number; y: number } | null;
}

const CLOSED_AT_STATE: AtPickerState = {
  open: false,
  query: "",
  atIdx: -1,
  anchor: null,
};

// ── Composer ─────────────────────────────────────────────────────────────────

interface ComposerProps {
  project: string | null;
  onChangeProject: (id: string | null) => void;
  recentProjects?: typeof DEMO_RECENT_PROJECTS;
  /** When true, show stop button instead of send. Default false. */
  isRunning?: boolean;
  /** Submit the composed message. Trimmed; no-op on empty. */
  onSend?: (text: string) => void;
  /** Agent list (legacy — topbar uses AgentPickerButton; composer bar no longer mounts it). */
  agents?: AgentPickerAgent[];
  /** Currently selected agent id. */
  selectedAgentId?: string | null;
  /** Called when user picks a different agent — triggers new conversation in PageConv. */
  onSelectAgent?: (id: string) => void;
  /**
   * Controlled list of attached file/skill chips (OQ-B=B1).
   * Default empty — no DEMO_ATTACHED.
   */
  attachments?: AttachedChipData[];
  /** Called when the user clicks the × on a chip. */
  onRemoveAttachment?: (name: string) => void;
  /** Real skills list from /v1/skills (via PageConv). Default empty. */
  skills?: SkillChipData[];
  /**
   * Called when a skill is selected from SlashSkillMenu.
   * PageConv pushes a {kind:"skill"} chip into the controlled attachments list.
   */
  onAddSkill?: (skill: SkillChipData) => void;
  /**
   * Abort the running stream (wired from useConversationRun.abort).
   */
  onStop?: () => void;
  /** When true, indicates no model has been configured (gating sending) */
  noModel?: boolean;
  /**
   * When true, the composer is not ready to accept a send (e.g. conversation
   * is still being created on the server). Disables send button + Enter key
   * submit. Distinct from noModel/isRunning so each can render its own hint.
   */
  disabled?: boolean;
  /**
   * Hint shown next to the model meta when disabled is true and a more
   * specific reason is known (e.g. an error message from conversation create).
   * Default null — when null and disabled, a generic "会话准备中…" is shown.
   */
  disabledReason?: string | null;
  /**
   * Phase 8 — Conversation working directory.
   * Threaded straight through to ProjectPickerButton.
   */
  workingDirectory?: string | null;
  /**
   * Phase 8 — When true, the ProjectPickerButton is disabled and the
   * dropdown never opens.
   */
  lockedWorkingDirectory?: boolean;
  /**
   * Phase 8 — Called with the absolute path the Tauri file dialog returned.
   */
  onPickWorkspace?: (absPath: string) => void;
  /** Browse project → FileExplorer select mode (Plan 07). */
  onBrowseProject?: () => void;
  /** Conversation permission mode lifted in PageConv (D-P1). */
  permissionMode?: ConversationPermissionMode;
  onChangePermissionMode?: (next: ConversationPermissionMode) => void;
  conversationId?: string | null;
  /**
   * Selected model for this conversation, as a model id matched against the
   * ModelPicker catalog. PageConv persists the pick to the conversation's sticky
   * modelRef (ADR-0008); here it only drives the picker's checked state.
   */
  selectedModelId?: string | null;
  onSelectModel?: (modelId: string) => void;
  /** Attach file chip from AtFilePicker or FileExplorer select mode. */
  onAttachFile?: (node: FileNodeData) => void;
  /** Fidelity capture only — skip IntersectionObserver and force shrink reflow. */
  forceShrunk?: boolean;
  /** Fidelity capture only — fixture catalog for ModelPicker. */
  fidelityModelProviders?: Connection[];
}

export function Composer({
  project,
  onChangeProject,
  recentProjects = DEMO_RECENT_PROJECTS,
  isRunning = false,
  onSend,
  attachments = [],
  onRemoveAttachment,
  skills = [],
  onAddSkill,
  onStop,
  noModel = false,
  disabled = false,
  disabledReason = null,
  workingDirectory = null,
  lockedWorkingDirectory = false,
  onPickWorkspace,
  onBrowseProject,
  permissionMode = "default",
  onChangePermissionMode,
  conversationId = null,
  selectedModelId = null,
  onSelectModel,
  onAttachFile,
  forceShrunk = false,
  fidelityModelProviders,
}: ComposerProps) {
  const [val, setVal] = useState("");
  const [slashOpen, setSlashOpen] = useState(false);
  const [slashQuery, setSlashQuery] = useState("");
  const [atState, setAtState] = useState<AtPickerState>(CLOSED_AT_STATE);
  const [isShrunk, setIsShrunk] = useState(forceShrunk);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (forceShrunk) {
      setIsShrunk(true);
      return;
    }
    if (new URLSearchParams(window.location.search).has("fidelity")) {return;}

    const win = document.querySelector(".app-window");
    if (win?.getAttribute("data-composer-shrink") !== "on") {return;}

    const scroller = document.querySelector(".conv-stream") as HTMLElement | null;
    if (scroller == null) {return;}

    let sentinel = scroller.querySelector(".composer-shrink-sentinel") as HTMLElement | null;
    if (sentinel == null) {
      sentinel = document.createElement("div");
      sentinel.className = "composer-shrink-sentinel";
      sentinel.style.cssText =
        "position:absolute;top:0;left:0;width:1px;height:200px;pointer-events:none;";
      scroller.prepend(sentinel);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry != null) {
          setIsShrunk(!entry.isIntersecting);
        }
      },
      { root: scroller, threshold: 0 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [workingDirectory, forceShrunk]);

  function submit() {
    const text = val.trim();
    if (!text || !onSend || isRunning || noModel || disabled) {return;}
    onSend(text);
    setVal("");
    setSlashOpen(false);
    setSlashQuery("");
    setAtState(CLOSED_AT_STATE);
  }

  function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const v = e.target.value;
    const caret = e.target.selectionStart ?? v.length;
    setVal(v);

    const atIdx = v.lastIndexOf("@", caret - 1);
    const slashIdx = v.lastIndexOf("/", caret - 1);
    const lastTrigger = atIdx > slashIdx ? "@" : slashIdx >= 0 ? "/" : null;

    if (lastTrigger === "@" && (atIdx === 0 || /\s/.test(v[atIdx - 1] ?? ""))) {
      const q = v.slice(atIdx + 1, caret);
      if (!/\s/.test(q)) {
        setAtState({
          open: true,
          query: q,
          atIdx,
          anchor: getCaretCoords(textareaRef.current),
        });
        setSlashOpen(false);
        setSlashQuery("");
        return;
      }
    }

    if (lastTrigger === "/" && (slashIdx === 0 || /\s/.test(v[slashIdx - 1] ?? ""))) {
      const q = v.slice(slashIdx + 1, caret);
      if (!/\s/.test(q)) {
        setSlashQuery(q);
        setSlashOpen(true);
        setAtState(CLOSED_AT_STATE);
        return;
      }
    }

    setAtState(CLOSED_AT_STATE);
    setSlashOpen(false);
    setSlashQuery("");
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (atState.open || slashOpen) {
      if (e.key === "Enter" || e.key === "Tab" || e.key === "ArrowUp" || e.key === "ArrowDown") {
        return;
      }
    }
    if (e.key === "Enter" && !e.shiftKey && !slashOpen && !atState.open) {
      e.preventDefault();
      submit();
    }
  }

  function handleSkillSelect(skill: SkillChipData) {
    setVal((prev) => prev.replace(/\/\w*$/, ""));
    setSlashOpen(false);
    setSlashQuery("");
    onAddSkill?.(skill);
  }

  function handleAtAttachFile(node: FileNodeData) {
    if (atState.atIdx >= 0) {
      setVal((prev) => prev.slice(0, atState.atIdx) + prev.slice(atState.atIdx + 1 + atState.query.length));
    }
    onAttachFile?.(node);
    setAtState(CLOSED_AT_STATE);
  }

  const sendDisabled = !val.trim() || noModel || disabled;

  return (
    <div className="composer-wrap" data-shrunk={isShrunk ? "on" : "off"}>
      <div className="composer-stack">
        <div className="composer">
          {attachments.length > 0 && (
            <div className="composer-attached-row">
              {attachments.map((chip, i) =>
                chip.kind === "file" ? (
                  <div key={i} className="attached-chip">
                    <span className="ext">{chip.ext}</span>
                    <span>{chip.name}</span>
                    <button
                      className="x"
                      type="button"
                      aria-label={`移除 ${chip.name}`}
                      onClick={() => onRemoveAttachment?.(chip.name)}
                    >
                      <svg viewBox="0 0 9 9" width="9" height="9" aria-hidden="true">
                        <path
                          d="M1 1l7 7M8 1l-7 7"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                  </div>
                ) : (
                  <div key={i} className="attached-chip is-skill">
                    <span>{chip.name}</span>
                    <button
                      className="x"
                      type="button"
                      aria-label={`移除技能 ${chip.name}`}
                      onClick={() => onRemoveAttachment?.(chip.name)}
                    >
                      <svg viewBox="0 0 9 9" width="9" height="9" aria-hidden="true">
                        <path
                          d="M1 1l7 7M8 1l-7 7"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                  </div>
                ),
              )}
            </div>
          )}

          <div className="composer-input-wrap">
            <textarea
              ref={textareaRef}
              className="composer-input"
              placeholder="问点什么…  /skill 触发技能,@file 附加文件"
              value={val}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              rows={1}
            />
            <AtFilePicker
              open={atState.open}
              workingDirectory={workingDirectory}
              query={atState.query}
              anchor={atState.anchor}
              onAttachFile={handleAtAttachFile}
              onClose={() => setAtState(CLOSED_AT_STATE)}
              textareaRef={textareaRef}
            />
          </div>

          <div className="composer-bar">
            <div className="composer-bar-l">
              <ProjectPickerButton
                project={project}
                recentProjects={recentProjects}
                onChangeProject={onChangeProject}
                workingDirectory={workingDirectory}
                locked={lockedWorkingDirectory}
                onPickWorkspace={onPickWorkspace ?? (() => {})}
              />
              <AttachMenu onBrowseProject={onBrowseProject ?? (() => {})} />
              <PermPicker
                conversationId={conversationId}
                currentMode={permissionMode}
                onChange={onChangePermissionMode ?? (() => {})}
              />
            </div>

            <div className="composer-bar-r">
              <ModelPicker
                selectedModelId={selectedModelId}
                onSelectModel={onSelectModel ?? (() => {})}
                fidelityProviders={fidelityModelProviders}
              />
              {isRunning ? (
                <button
                  className="cbtn-stop"
                  type="button"
                  aria-label="停止生成"
                  onClick={onStop}
                >
                  <StopSquareIcon />
                </button>
              ) : (
                <button
                  className="cbtn cbtn-send"
                  type="button"
                  aria-label="发送消息"
                  disabled={sendDisabled}
                  title={disabled ? (disabledReason ?? "会话准备中…") : undefined}
                  onClick={submit}
                >
                  <SendIcon />
                </button>
              )}
            </div>
          </div>
        </div>

        {slashOpen && (
          <SlashSkillMenu
            query={slashQuery}
            skills={skills}
            onSelect={handleSkillSelect}
            onClose={() => setSlashOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
