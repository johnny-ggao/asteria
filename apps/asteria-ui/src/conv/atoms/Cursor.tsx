/**
 * Cursor — streaming text-position blinking caret.
 *
 * Design source: .design-handoff/project/shared/conv-atoms.jsx:30
 *                .design-handoff/project/shared/conv-extra.css:170-178
 *                  (.stream-cursor + @keyframes blink — 1s steps(2, start) infinite)
 *
 * Pure view, zero state. Rendered at end of running-state TurnReply text.
 */

export function Cursor(): JSX.Element {
  return <span className="stream-cursor" aria-hidden="true" />;
}
