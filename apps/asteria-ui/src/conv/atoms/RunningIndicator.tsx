/**
 * RunningIndicator — "··· 正在生成回复" three-dot animation.
 *
 * Design source: .design-handoff/project/shared/conv-extra-4.css
 *   .turn-reply-pending / .trp-dots / trpBlink keyframe
 *
 * Rendered below the plan fold when status=running (in TurnReply or MsgTurn).
 */

export function RunningIndicator() {
  return (
    <div className="turn-reply-pending">
      <span className="trp-dots" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span className="trp-label">正在生成回复</span>
    </div>
  );
}
