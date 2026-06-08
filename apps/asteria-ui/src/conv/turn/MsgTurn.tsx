/**
 * MsgTurn — one full assistant turn: plan fold + reply.
 *
 * Design source: .design-handoff/project/shared/turn-block.jsx (MsgTurn)
 *
 * Composition:
 *   .msg-turn.is-{status}
 *     PlanFold   (if steps.length > 0)
 *     TurnReply  (reply text or pending placeholder)
 *
 * This component is a pure view shell; it is NOT responsible for owning
 * run state — props come from the parent page (S10 will wire AI SDK UIMessage.parts).
 */

import { MsgActions, formatTokens } from "./MsgActions";
import { PlanFold } from "./PlanFold";
import { TurnReply } from "./TurnReply";
import type { MsgTurnProps } from "./types";

export function MsgTurn({
  plan,
  replyText,
  status,
  duration,
  client,
  memoryKeys,
  tokenTotal,
}: MsgTurnProps): JSX.Element {
  const tokens = formatTokens(tokenTotal);
  return (
    <div className={`msg-turn is-${status}`}>
      {plan.length > 0 && (
        <PlanFold steps={plan} status={status} duration={duration} client={client} />
      )}
      <TurnReply text={replyText} status={status} memoryKeys={memoryKeys} />
      {status !== "running" && <MsgActions side="assist" tokens={tokens} />}
    </div>
  );
}
