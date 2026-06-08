/**
 * MsgUserBubble — user message bubble with optional in-bubble skill chips.
 *
 * chat6: skill chips live inside `.msg-user.has-skill` via SkillChipStrip, not floating.
 */

import { SkillChipStrip, type SkillChipData } from "../composer/SkillChip";

export interface MsgUserBubbleProps {
  text: string;
  skills?: SkillChipData[];
}

export function MsgUserBubble({ text, skills }: MsgUserBubbleProps) {
  const skillList = skills && skills.length > 0 ? skills : null;
  return (
    <div className="msg-user-wrap">
      <div className={`msg-user${skillList ? " has-skill" : ""}`}>
        {skillList ? <SkillChipStrip skills={skillList} /> : null}
        <div className="msg-user-text">{text}</div>
      </div>
    </div>
  );
}
