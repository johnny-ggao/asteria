/**
 * phase4-fidelity-states.ts — Phase 4 D-08 pixel-fidelity capture states.
 *
 * 3 atom states (FileExplorer empty/tree, FilePreview modal) render in
 * FidelityHarness. 2 PageConv scene states render full PageConv via App.tsx.
 */

export type Phase4AtomFidelityState =
  | "file-explorer-empty"
  | "file-explorer-tree"
  | "file-preview-modal";

export type Phase4ConvSceneFidelityState =
  | "conv-drawer-open"
  | "conv-preview-modal-open";

export const PHASE4_ATOM_FIDELITY_STATES: ReadonlyArray<Phase4AtomFidelityState> = [
  "file-explorer-empty",
  "file-explorer-tree",
  "file-preview-modal",
];

export const PHASE4_CONV_SCENE_FIDELITY_STATES: ReadonlyArray<Phase4ConvSceneFidelityState> = [
  "conv-drawer-open",
  "conv-preview-modal-open",
];

export function isPhase4AtomFidelityState(
  s: string | null,
): s is Phase4AtomFidelityState {
  return s !== null && (PHASE4_ATOM_FIDELITY_STATES as ReadonlyArray<string>).includes(s);
}

export function isPhase4ConvSceneFidelityState(
  s: string | null,
): s is Phase4ConvSceneFidelityState {
  return s !== null && (PHASE4_CONV_SCENE_FIDELITY_STATES as ReadonlyArray<string>).includes(s);
}
