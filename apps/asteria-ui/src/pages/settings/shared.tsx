/**
 * Shared atoms for settings sub-pages.
 * Ported from .design-handoff/project/shared/pages-agents-editor.jsx (Block, FormRow, Toggle)
 * and pages-rest.jsx (ToggleSimple, PdrawSection).
 */

import { useState, type ReactNode } from "react";

// ── FormRow ────────────────────────────────────────────────────────────
interface FormRowProps {
  label: string;
  hint?: string;
  children: ReactNode;
}

export function FormRow({ label, hint, children }: FormRowProps) {
  return (
    <div className="form-row">
      <div className="form-row-lhs">
        <div className="form-row-label">{label}</div>
        {hint && <div className="form-row-hint">{hint}</div>}
      </div>
      <div className="form-row-rhs">{children}</div>
    </div>
  );
}

// ── Block ──────────────────────────────────────────────────────────────
interface BlockProps {
  title: string;
  sub?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
}

export function Block({ title, sub, action, children }: BlockProps) {
  return (
    <section className="ed2-block">
      <header className="ed2-block-h">
        <div>
          <h3 className="ed2-block-title">{title}</h3>
          {sub && <p className="ed2-block-sub">{sub}</p>}
        </div>
        {action}
      </header>
      {children && <div className="ed2-block-body">{children}</div>}
    </section>
  );
}

// ── ToggleSimple ───────────────────────────────────────────────────────
interface ToggleSimpleProps {
  checked: boolean;
  onChange?: () => void;
  defaultChecked?: boolean;
}

export function ToggleSimple({ checked, onChange }: ToggleSimpleProps) {
  return (
    <span
      className={"tog" + (checked ? " is-on" : "")}
      onClick={(e) => {
        e.stopPropagation();
        onChange?.();
      }}
      role="switch"
      aria-checked={checked}
    >
      <span className="tog-thumb" />
    </span>
  );
}

// ── PdrawSection ───────────────────────────────────────────────────────
interface PdrawSectionProps {
  title?: string;
  sub?: string;
  action?: ReactNode;
  children?: ReactNode;
  /** Click header to expand/collapse body. */
  collapsible?: boolean;
  /** Only used when `collapsible` is true. Defaults to expanded. */
  defaultExpanded?: boolean;
}

export function PdrawSection({
  title,
  sub,
  action,
  children,
  collapsible = false,
  defaultExpanded = true,
}: PdrawSectionProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const hasHeader = Boolean(title || action);
  const isExpanded = !collapsible || expanded;

  const headerInner = (
    <>
      <div className="pdraw-section-h-text">
        {title && <h4 className="pdraw-section-t">{title}</h4>}
        {sub && <p className="pdraw-section-s">{sub}</p>}
      </div>
      {collapsible ? (
        <svg
          className={"pdraw-section-chev" + (isExpanded ? " is-open" : "")}
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          aria-hidden="true"
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      ) : (
        action
      )}
    </>
  );

  return (
    <section
      className={
        "pdraw-section" +
        (hasHeader ? "" : " pdraw-section--headless") +
        (collapsible ? " pdraw-section--collapsible" : "") +
        (collapsible && !isExpanded ? " is-collapsed" : "")
      }
    >
      {hasHeader &&
        (collapsible ? (
          <button
            type="button"
            className="pdraw-section-h pdraw-section-trigger"
            aria-expanded={isExpanded}
            onClick={() => setExpanded((open) => !open)}
          >
            {headerInner}
          </button>
        ) : (
          <div
            className="pdraw-section-h"
            style={{
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "space-between",
              marginBottom: 12,
            }}
          >
            {headerInner}
          </div>
        ))}
      {isExpanded && <div className="pdraw-section-b">{children}</div>}
    </section>
  );
}
