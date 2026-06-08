/**
 * SlashSkillMenu — dropdown menu triggered by typing "/" or clicking /技能 in the composer.
 *
 * Renders above the composer as a just-in-place float (not escape-viewport).
 * Skills list comes from the `skills` prop (real /v1/skills data mapped in PageConv).
 * DEMO_SKILLS removed — OQ-B=B1.
 *
 * Plan 05-11 Gap 4: ArrowUp/Down/Enter/Tab/Escape keyboard navigation.
 *
 * Design: uses same surface/border/shadow as cbtn-project-menu (from conv-extra-4.css).
 */

import { useEffect, useMemo, useRef, useState } from "react";
import type { SkillChipData } from "./SkillChip";

interface SlashSkillMenuProps {
  query: string;
  /** Real skills list — provided by Composer from PageConv (via /v1/skills). */
  skills: SkillChipData[];
  onSelect: (skill: SkillChipData) => void;
  onClose: () => void;
}

export function SlashSkillMenu({ query, skills, onSelect, onClose }: SlashSkillMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const filtered = useMemo(() => {
    const needle = query.toLowerCase();
    return skills.filter(
      (s) => s.name.toLowerCase().includes(needle) || (s.label ?? "").includes(query),
    );
  }, [skills, query]);

  // Reset highlight when filter changes
  useEffect(() => {
    setHighlightedIndex(0);
  }, [query, filtered.length]);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [onClose]);

  // Keyboard navigation — mirrors AtFilePicker pattern
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightedIndex((i) => Math.min(i + 1, Math.max(filtered.length - 1, 0)));
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightedIndex((i) => Math.max(i - 1, 0));
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        const selected = filtered[highlightedIndex];
        if (selected == null) {return;}
        e.preventDefault();
        onSelect(selected);
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [filtered, highlightedIndex, onSelect, onClose]);

  if (filtered.length === 0) {return null;}

  return (
    <div
      className="slash-skill-menu"
      ref={menuRef}
      role="listbox"
      aria-label="技能列表"
    >
      <div className="cppm-section">/技能</div>
      {filtered.map((skill, i) => (
        <button
          key={skill.name}
          className={"cppm-item" + (i === highlightedIndex ? " is-highlighted" : "")}
          role="option"
          aria-selected={i === highlightedIndex}
          onClick={() => {
            onSelect(skill);
            onClose();
          }}
        >
          <span className="cppm-item-l">
            <span className="cppm-item-name">/{skill.name}</span>
            {skill.label && <span className="cppm-item-meta">{skill.label}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}
