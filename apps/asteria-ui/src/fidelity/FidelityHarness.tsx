/**
 * FidelityHarness — top-level capture wrapper for Phase 3 D-04 pixel-fidelity
 * verification (4 atoms + 6 PageConv scenes = 10 PNG).
 *
 * Mounted by App.tsx when `?fidelity=<state>` matches one of the new Phase 3
 * states (see fidelity-turns.ts state enums). Bypasses RuntimeProvider /
 * AppWindow / Sidebar so the harness Chrome screenshots exactly the atom or
 * scene without surrounding chrome.
 *
 * Atom states render the bare component on a centered fidelity stage.
 * Scene states render <MsgCol> + <MsgTurn> (assist side) or <MsgCol> +
 * <MsgUserBubble> (user side), mirroring PageConv composition.
 *
 * W-05: scenes `done-turn` / `multi-step-plan` carry tokenTotal=2412 from
 * the fixture so `2.4k tok` is visible despite backend not yet emitting usage.
 */

import { Cursor } from "../conv/atoms/Cursor";
import { Thinking } from "../conv/atoms/Thinking";
import { MsgActions } from "../conv/turn/MsgActions";
import { MsgCol } from "../conv/turn/MsgCol";
import { MsgTurn } from "../conv/turn/MsgTurn";
import { MsgUserBubble } from "../conv/turn/MsgUserBubble";
import { FileExplorer } from "../conv/files/FileExplorer";
import { FilePreview } from "../conv/files/FilePreview";
import {
  ATOM_CURSOR_FIXTURE,
  ATOM_MSG_ACTIONS_FIXTURE,
  ATOM_MSG_USER_BUBBLE_FIXTURE,
  ATOM_THINKING_FIXTURE,
  SCENE_TURN_PROPS,
  USER_BUBBLE_SCENE,
  isAtomFidelityState,
  isSceneFidelityState,
  type AtomFidelityState,
  type SceneFidelityState,
} from "../conv/runtime/__tests__/__fixtures__/fidelity-turns";
import { isPhase4AtomFidelityState, type Phase4AtomFidelityState } from "./phase4-fidelity-states";

interface FidelityHarnessProps {
  state: string;
}

export function FidelityHarness({ state }: FidelityHarnessProps): JSX.Element | null {
  if (isAtomFidelityState(state)) {
    return (
      <div className="fidelity-stage fidelity-stage-atom" data-fidelity={state}>
        <AtomRenderer state={state} />
      </div>
    );
  }
  if (isPhase4AtomFidelityState(state)) {
    return (
      <div
        className={`fidelity-stage fidelity-stage-atom${state === "file-preview-modal" ? " fidelity-stage-file-preview" : ""}`}
        data-fidelity={state}
      >
        <Phase4AtomRenderer state={state} />
      </div>
    );
  }
  if (isSceneFidelityState(state)) {
    return (
      <div className="fidelity-stage fidelity-stage-scene" data-fidelity={state}>
        <SceneRenderer state={state} />
      </div>
    );
  }
  return null;
}

function AtomRenderer({ state }: { state: AtomFidelityState }): JSX.Element {
  switch (state) {
    case "msg-actions":
      return (
        <div className="fidelity-atom-frame">
          <MsgActions {...ATOM_MSG_ACTIONS_FIXTURE} />
        </div>
      );
    case "cursor":
      return (
        <div className="fidelity-atom-frame">
          <span>{ATOM_CURSOR_FIXTURE.precedingText}</span>
          <Cursor />
        </div>
      );
    case "thinking":
      // split-view single PNG: left half closed, right half open
      return (
        <div className="fidelity-atom-frame fidelity-thinking-split">
          <div className="fidelity-thinking-half" data-side="left">
            <Thinking
              summary={ATOM_THINKING_FIXTURE.summary}
              durationMs={ATOM_THINKING_FIXTURE.durationMs}
              body={ATOM_THINKING_FIXTURE.body}
              defaultOpen={false}
            />
          </div>
          <div className="fidelity-thinking-half" data-side="right">
            <Thinking
              summary={ATOM_THINKING_FIXTURE.summary}
              durationMs={ATOM_THINKING_FIXTURE.durationMs}
              body={ATOM_THINKING_FIXTURE.body}
              defaultOpen={true}
            />
          </div>
        </div>
      );
    case "user-bubble":
      return (
        <div className="fidelity-atom-frame">
          <MsgCol side="user">
            <MsgUserBubble
              text={ATOM_MSG_USER_BUBBLE_FIXTURE.text}
              skills={ATOM_MSG_USER_BUBBLE_FIXTURE.skills}
            />
          </MsgCol>
        </div>
      );
  }
}

function Phase4AtomRenderer({ state }: { state: Phase4AtomFidelityState }): JSX.Element {
  switch (state) {
    case "file-explorer-empty":
      return (
        <div style={{ width: 320, height: 720 }}>
          <FileExplorer
            onOpenFile={() => {}}
            workingDirectory={null}
          />
        </div>
      );
    case "file-explorer-tree":
      return (
        <div style={{ width: 320, height: 720 }}>
          <FileExplorer
            onOpenFile={() => {}}
            workingDirectory={null}
            demoFixture
          />
        </div>
      );
    case "file-preview-modal":
      return (
        <FilePreview
          file={{ type: "file", name: "use-hover-scroll.ts", ext: "TS" }}
          onClose={() => {}}
        />
      );
  }
}

function SceneRenderer({ state }: { state: SceneFidelityState }): JSX.Element {
  if (state === "user-turn-with-skill") {
    return (
      <div className="fidelity-scene-frame">
        <MsgCol side="user">
          <MsgUserBubble
            text={USER_BUBBLE_SCENE.text}
            skills={USER_BUBBLE_SCENE.skills}
          />
          <div className="msg-user-meta">刚刚 · 已发送 · 已读取上下文 4</div>
        </MsgCol>
      </div>
    );
  }
  const turnProps = SCENE_TURN_PROPS[state];
  return (
    <div className="fidelity-scene-frame">
      <MsgCol side="assist">
        <MsgTurn
          plan={turnProps.plan}
          replyText={turnProps.replyText}
          status={turnProps.status}
          duration={turnProps.duration}
          memoryKeys={turnProps.memoryKeys}
          tokenTotal={turnProps.tokenTotal}
        />
      </MsgCol>
    </div>
  );
}
