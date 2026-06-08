/**
 * SkillChip — renders inside .msg-user.has-skill as a strip at the top of the user bubble.
 *
 * chat6 hard rule: skill chips render INSIDE the user bubble via .msg-user-skills,
 * with a full-width dashed divider (CSS border-bottom on .msg-user-skills).
 * They are NOT floating elements in the DOM.
 *
 * Design source: conv-extra-4.css .msg-skill-chip + tone-* variants.
 * Tone variants: default (purple) / warm / cool / green.
 */

export type SkillTone = "warm" | "cool" | "green" | undefined;

export interface SkillChipData {
  name: string;
  label?: string;
  tone?: SkillTone;
}

interface SkillChipProps {
  name: string;
  label?: string;
  tone?: SkillTone;
}

/** Spark icon (✦) — inline SVG to match design's Icon.spark */
function SparkIcon() {
  return (
    <svg width="9" height="9" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
      <path d="M6 0c0 3.314-2.686 6-6 6 3.314 0 6 2.686 6 6 0-3.314 2.686-6 6-6-3.314 0-6-2.686-6-6z" />
    </svg>
  );
}

export function SkillChip({ name, tone }: SkillChipProps) {
  const toneClass = tone ? ` tone-${tone}` : "";
  return (
    <span className={`msg-skill-chip${toneClass}`}>
      <span className="sc-ico">
        <SparkIcon />
      </span>
      <span className="sc-name">/{name}</span>
    </span>
  );
}

/** Renders the skill chip strip at the top of a user bubble (inside .msg-user.has-skill). */
interface SkillChipStripProps {
  skills: SkillChipData[];
}

export function SkillChipStrip({ skills }: SkillChipStripProps) {
  if (!skills || skills.length === 0) {return null;}
  return (
    <div className="msg-user-skills">
      {skills.map((s, i) => (
        <SkillChip key={i} name={s.name} label={s.label} tone={s.tone} />
      ))}
    </div>
  );
}
