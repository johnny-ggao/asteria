/**
 * FidelityComposerHarness — Phase 5 atom pixel-fidelity captures (5 PNG).
 *
 * Renders isolated composer affordances on a clean stage when App.tsx sees
 * ?fidelity=composer-* atom states.
 */

import { ModelPicker } from "../conv/composer/ModelPicker";
import { AttachMenu } from "../conv/composer/AttachMenu";
import { PermPicker } from "../conv/composer/PermPicker";
import { AtFilePicker } from "../conv/composer/AtFilePicker";
import {
  FIDELITY_AT_FILE_FIXTURE,
  FIDELITY_MODEL_PROVIDERS,
  FIDELITY_SELECTED_MODEL_ID,
  FIDELITY_WORKING_DIRECTORY,
} from "./composer-fidelity-fixtures";
import type { Phase5AtomFidelityState } from "./phase5-fidelity-states";

interface FidelityComposerHarnessProps {
  state: Phase5AtomFidelityState;
}

export function FidelityComposerHarness({ state }: FidelityComposerHarnessProps) {
  return (
    <div className="fidelity-stage fidelity-stage-atom fidelity-stage-composer" data-fidelity={state}>
      <Phase5AtomRenderer state={state} />
    </div>
  );
}

function Phase5AtomRenderer({ state }: { state: Phase5AtomFidelityState }) {
  switch (state) {
    case "composer-model-picker-open":
      // Plan 05-13 Gap 1: anchored popover renders `bottom: calc(100% + 8px)`
      // above the trigger button, so the atom frame needs top padding so the
      // popover stays inside the 1280×800 capture viewport.
      return (
        <main className="content fidelity-modal-host-shell">
          <div
            className="fidelity-atom-frame fidelity-composer-bar-frame"
            style={{ position: "relative", paddingTop: 520, alignItems: "flex-end" }}
          >
            <ModelPicker
              selectedModelId={FIDELITY_SELECTED_MODEL_ID}
              onSelectModel={() => {}}
              fidelityProviders={FIDELITY_MODEL_PROVIDERS}
              fidelityDefaultOpen
              fidelityHoverProviderId="anthropic"
            />
          </div>
        </main>
      );
    case "composer-attach-menu-open":
      return (
        <div
          className="fidelity-atom-frame fidelity-composer-bar-frame"
          style={{ position: "relative", paddingTop: 360, alignItems: "flex-end" }}
        >
          <AttachMenu onBrowseProject={() => {}} fidelityDefaultOpen />
        </div>
      );
    case "composer-perm-picker-default":
      return (
        <div className="fidelity-atom-frame fidelity-composer-bar-frame">
          <PermPicker
            conversationId="fidelity-conv"
            currentMode="default"
            onChange={() => {}}
          />
        </div>
      );
    case "composer-perm-picker-full":
      return (
        <div className="fidelity-atom-frame fidelity-composer-bar-frame">
          <PermPicker
            conversationId="fidelity-conv"
            currentMode="full_access"
            onChange={() => {}}
          />
        </div>
      );
    case "composer-at-file-picker-open":
      return (
        <div
          className="fidelity-atom-frame fidelity-at-picker-frame"
          style={{ position: "relative", minWidth: 420, minHeight: 360 }}
        >
          <div className="composer-input-wrap" style={{ position: "relative" }}>
            <textarea
              className="composer-input"
              readOnly
              value="@tok"
              rows={1}
              style={{ width: "100%" }}
            />
            <AtFilePicker
              open
              workingDirectory={FIDELITY_WORKING_DIRECTORY}
              query="tok"
              anchor={{ x: 24, y: 48 }}
              fixtureNodes={FIDELITY_AT_FILE_FIXTURE}
              onAttachFile={() => {}}
              onClose={() => {}}
            />
          </div>
        </div>
      );
    case "composer-modal-host-default":
      return <ModalHostAtom />;
  }
}

function ModalHostAtom() {
  return (
    <main className="content fidelity-modal-host-shell">
      <div className="amod-scrim" aria-hidden="true" />
      <div className="amod" role="dialog" aria-modal="true" aria-label="Modal host fidelity">
        <div className="amod-body" style={{ minHeight: 120 }} />
      </div>
    </main>
  );
}
