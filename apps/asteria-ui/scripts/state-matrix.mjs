/**
 * state-matrix.mjs — shared state matrix definition for pixel-fidelity harness.
 *
 * Each entry covers the {page, states} pairs to capture and compare.
 * States are derived from chat6.md + chat8.md design definitions.
 *
 * Live states (kept per plan §resolve-on-port):
 *   - default: normal idle state
 *   - dark: data-theme="dark" variant
 *   - hover-actions: message action buttons revealed on hover (conv only)
 *   - running-plan: "执行计划" fold in running/orange-spinner state (conv only)
 *   - empty: convState=empty (conv: no messages) (conv only)
 *   - warn: convState=warn (conv: rate-limit or connectivity warning) (conv only)
 *   - file-explorer-open: file explorer rail translateX-visible (conv only)
 *   - file-preview-open: file preview modal centered (conv only)
 *   - skill-upload-modal: skill upload modal overlay (skills only)
 *
 * Each slice that ships a new renderable state appends here.
 * tokens.css is FROZEN — new states go in separate slice CSS files.
 */

export const STATE_MATRIX = [
  {
    page: "conv",
    states: [
      "default",
      "hover-actions",
      "running-plan",
      "empty",
      "warn",
      "dark",
      "file-explorer-open",
      "file-preview-open",
    ],
  },
  { page: "agents",      states: ["default", "dark"] },
  { page: "editor",      states: ["default", "dark"] },
  { page: "history",     states: ["default", "dark"] },
  { page: "settings",    states: ["default", "dark", "provider-modal", "provider-modal-dark"] },
  { page: "skills",      states: ["default", "skill-upload-modal", "dark"] },
  { page: "schedules",   states: ["default", "dark", "editor"] },
  { page: "connections", states: ["default", "dark"] },
  { page: "channels",    states: ["default", "dark"] },
  { page: "pairings",    states: ["default", "dark"] },
];
