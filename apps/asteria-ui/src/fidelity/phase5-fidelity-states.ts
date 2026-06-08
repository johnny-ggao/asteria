/**
 * phase5-fidelity-states.ts — Phase 5 D-08 pixel-fidelity capture states.
 *
 * 6 atom states render in FidelityComposerHarness.
 * 3 PageConv scene states render full PageConv via App.tsx.
 *
 * Plan 05-13 gap closure: added `composer-perm-picker-default` atom (Gap 3
 * baseline shield) and `composer-empty-no-prompts` scene (Gap 5 — PageConv
 * empty state with quick-prompt buttons removed).
 */

export type Phase5AtomFidelityState =
  | "composer-model-picker-open"
  | "composer-attach-menu-open"
  | "composer-perm-picker-default"
  | "composer-perm-picker-full"
  | "composer-at-file-picker-open"
  | "composer-modal-host-default";

export type Phase5ConvSceneFidelityState =
  | "composer-normal"
  | "composer-shrunk"
  | "composer-empty-no-prompts";

export const PHASE5_ATOM_FIDELITY_STATES: ReadonlyArray<Phase5AtomFidelityState> = [
  "composer-model-picker-open",
  "composer-attach-menu-open",
  "composer-perm-picker-default",
  "composer-perm-picker-full",
  "composer-at-file-picker-open",
  "composer-modal-host-default",
];

export const PHASE5_CONV_SCENE_FIDELITY_STATES: ReadonlyArray<Phase5ConvSceneFidelityState> = [
  "composer-normal",
  "composer-shrunk",
  "composer-empty-no-prompts",
];

export function isPhase5AtomFidelityState(
  s: string | null,
): s is Phase5AtomFidelityState {
  return s !== null && (PHASE5_ATOM_FIDELITY_STATES as ReadonlyArray<string>).includes(s);
}

export function isPhase5ConvSceneFidelityState(
  s: string | null,
): s is Phase5ConvSceneFidelityState {
  return s !== null && (PHASE5_CONV_SCENE_FIDELITY_STATES as ReadonlyArray<string>).includes(s);
}
