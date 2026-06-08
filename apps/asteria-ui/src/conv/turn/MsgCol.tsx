/**
 * MsgCol — the column container that holds a message's content.
 *
 * chat6 hard rule: ALL messages left-aligned.
 *   - .msg-row.is-user  align-items: flex-start  (conv-extra-4.css overrides pages.css)
 *   - .msg-row.is-assist align-items: flex-start
 *   - .msg-col inside user row: align-items: flex-start
 *
 * This component renders a .msg-row wrapper + .msg-head + .msg-col,
 * used for both user and assistant turns in the structural skeleton.
 */

import { MsgHead } from "./MsgHead";

interface MsgColProps {
  side: "user" | "assist";
  children: React.ReactNode;
}

export function MsgCol({ side, children }: MsgColProps) {
  return (
    <div className={`msg-row is-${side}`}>
      <MsgHead side={side} />
      <div className="msg-col">{children}</div>
    </div>
  );
}
