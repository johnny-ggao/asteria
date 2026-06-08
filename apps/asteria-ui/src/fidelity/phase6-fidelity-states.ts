/**
 * phase6-fidelity-states.ts — Phase 6 page-alignment-pass-a fidelity states.
 *
 * 2 settings-page states open the ProviderModal (anthropic provider, empty
 * credentials) so the capture harness can shoot the provider modal in
 * light + dark themes.
 *
 * Unlike Phase 4/5, these states do NOT bypass AppWindow/Sidebar — App.tsx
 * only uses the guard to surface the URL `?fidelity=` value so that
 * SetModels.tsx can read it at mount and trigger `setOpenProv(anthropic)`.
 */

export type Phase6FidelityState = "provider-modal" | "provider-modal-dark";

export const PHASE6_FIDELITY_STATES: ReadonlyArray<Phase6FidelityState> = [
  "provider-modal",
  "provider-modal-dark",
];

export function isPhase6FidelityState(
  s: string | null,
): s is Phase6FidelityState {
  return s !== null && (PHASE6_FIDELITY_STATES as ReadonlyArray<string>).includes(s);
}
