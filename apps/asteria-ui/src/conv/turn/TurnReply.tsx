/**
 * TurnReply — assistant reply body.
 *
 * Design source: .design-handoff/project/shared/turn-block.jsx (MsgTurn reply section)
 *                .design-handoff/project/shared/conv-extra-4.css (.trp-dots / .turn-reply-pending)
 *
 * Behaviour:
 *  - done / text present   → .msg-assist-wrap with text
 *  - running / no text     → .turn-reply-pending with three-dot animation + "正在生成回复"
 *  - running / text present → .msg-assist-wrap (streaming started)
 *  - done / no text        → renders nothing
 *
 * Pure view — zero run-state ownership.
 */

import { MessageResponse } from "../../components/ai-elements";
import { Cursor } from "../atoms/Cursor";
import type { TurnReplyProps } from "./types";

export function TurnReply({ text, status, memoryKeys = [] }: TurnReplyProps) {
  const isRunning = status === "running";
  const hasText = text.length > 0;

  if (isRunning && !hasText) {
    return (
      <div className="turn-reply-pending">
        <span className="trp-dots">
          <span />
          <span />
          <span />
        </span>
        <span className="trp-label">正在生成回复</span>
      </div>
    );
  }

  if (!hasText) {return null;}

  return (
    <div className="msg-assist-wrap">
      <div className="msg-assist">
        <div className="msg-assist-body">
          {memoryKeys.length > 0 && (
            <div className="turn-reply-memory">
              使用了 {memoryKeys.length} 条记忆
            </div>
          )}
          <MessageResponse>{text}</MessageResponse>
          {isRunning && <Cursor />}
        </div>
      </div>
    </div>
  );
}
