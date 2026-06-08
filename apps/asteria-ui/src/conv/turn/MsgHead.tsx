/**
 * MsgHead — avatar + name row header for a message.
 *
 * Head order: [avatar] name  (always left-to-right, never reversed)
 * User:     [L] You
 * Assistant: [RC] 研发协作员
 *
 * chat6 hard rule: all messages left-aligned, user head same left-to-right
 * order as assistant — NO right-justify on user side.
 */

interface MsgHeadProps {
  side: "user" | "assist";
}

export function MsgHead({ side }: MsgHeadProps) {
  if (side === "user") {
    return (
      <div className="msg-head">
        <div className="msg-avatar msg-avatar-user">L</div>
        <span className="msg-name">You</span>
      </div>
    );
  }
  return (
    <div className="msg-head">
      <div className="msg-avatar msg-avatar-assist">RC</div>
      <span className="msg-name">研发协作员</span>
    </div>
  );
}
