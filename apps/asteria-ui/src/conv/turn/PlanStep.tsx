/**
 * PlanStep — expandable single step row (9 kinds).
 *
 * Design source: .design-handoff/project/shared/turn-block.jsx PlanStep
 *                .design-handoff/project/shared/conv-extra-4.css plan-step rules
 *
 * States:
 *   done    → expandable; click opens StepDetail inline; shows chev + duration
 *   running → expandable; spinner in dot; orange label; ps-running-tag in meta
 *   pending → NOT expandable; opacity 0.55; cursor:default; no chev
 *
 * Quiet styling: no card decoration, dashed left rail is on the parent .turn-plan-body.
 * Inline expand only (Path A architecture: no portal, no modal).
 */

import { useEffect, useState } from "react";
import { StepDetail } from "./StepDetail";
import type { PlanStep as PlanStepType } from "./types";
import type { ApiClient } from "../../runtime/apiClient";

// ─── Per-kind SVG icons (inline, zero external deps) ──────────────────────────

function IconThink() {
  return (
    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="7" r="4.5" /><path d="M6 12.2h4M7 14h2" />
    </svg>
  );
}

function IconTool() {
  return (
    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 5h10M3 8h10M3 11h6" />
    </svg>
  );
}

function IconParallel() {
  return (
    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 4.5h5M3 8h10M3 11.5h4M11 4.5l2 1.5-2 1.5" />
    </svg>
  );
}

function IconAgent() {
  return (
    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="6" r="3" /><path d="M3 14c0-3 2-4.5 5-4.5s5 1.5 5 4.5" />
    </svg>
  );
}

function IconRetry() {
  return (
    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 8a6 6 0 1 1-2-4.5L14 5" /><path d="M14 2v3h-3" />
    </svg>
  );
}

function IconTodo() {
  return (
    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="10" height="10" rx="1.5" /><path d="M5.5 8.2l2 2 4-4.5" />
    </svg>
  );
}

function IconGlobe() {
  return (
    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="8" r="6" /><path d="M2 8h12M8 2c2 2 3 4 3 6s-1 4-3 6c-2-2-3-4-3-6s1-4 3-6" />
    </svg>
  );
}

function IconEdit() {
  return (
    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 2l3 3-8 8H3v-3z" />
    </svg>
  );
}

function IconWarn() {
  return (
    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 1l7 13H1z" /><path d="M8 6v3M8 11v.5" />
    </svg>
  );
}

function IconChev() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 2l3 3-3 3" />
    </svg>
  );
}

const STEP_ICON: Record<string, () => JSX.Element> = {
  think:     IconThink,
  tool:      IconTool,
  parallel:  IconParallel,
  subagent:  IconAgent,
  retry:     IconRetry,
  todo:      IconTodo,
  websearch: IconGlobe,
  edit:      IconEdit,
  approval:  IconWarn,
  notice:    IconWarn,
};

const STEP_DEFAULT_LABEL: Record<string, string> = {
  think:     "思考",
  tool:      "工具调用",
  parallel:  "并行调用",
  subagent:  "子智能体",
  retry:     "重试",
  todo:      "任务清单",
  websearch: "联网搜索",
  edit:      "编辑文件",
  approval:  "等待确认",
  notice:    "运行提示",
};

// ─── PlanStep ─────────────────────────────────────────────────────────────────

interface PlanStepProps {
  step: PlanStepType;
  isLast: boolean;
  client?: ApiClient;
}

export function PlanStep({ step, isLast, client }: PlanStepProps) {
  const [open, setOpen] = useState(false);
  const state = step.state ?? "done";

  // Auto-expand approval steps when they become active so the user sees
  // the 允许/拒绝 buttons without having to click the step header first.
  useEffect(() => {
    if (step.kind === "approval" && state === "running") {
      setOpen(true);
    }
  }, [step.kind, state]);

  // pending steps are not expandable; all other states are expandable
  const expandable = state !== "pending";

  const Ic = STEP_ICON[step.kind] ?? IconTool;
  const label = step.label ?? STEP_DEFAULT_LABEL[step.kind] ?? step.kind;

  const cls = [
    "plan-step",
    `is-${step.kind}`,
    `is-state-${state}`,
    expandable ? "is-expandable" : "",
    open ? "is-open" : "",
    isLast ? "is-last" : "",
  ]
    .filter(Boolean)
    .join(" ");

  function handleClick() {
    if (!expandable) {return;}
    setOpen((o) => !o);
  }

  return (
    <div className={cls} data-call-id={step.callId}>
      <button
        className="plan-step-head"
        type="button"
        onClick={handleClick}
        aria-expanded={expandable ? open : undefined}
      >
        <span className="plan-step-dot">
          {state === "running" ? (
            <span className="ps-spinner" />
          ) : (
            <Ic />
          )}
        </span>

        <span className="plan-step-label">{label}</span>

        {step.target && (
          <span className="plan-step-target">{step.target}</span>
        )}

        <span className="plan-step-meta">
          {step.note && <span>{step.note}</span>}
          {state === "running" && (
            <span className="ps-running-tag">运行中</span>
          )}
          {step.duration && (
            <span className="meta-mono">{step.duration}</span>
          )}
        </span>

        {expandable && (
          <span className="plan-step-chev">
            <IconChev />
          </span>
        )}
      </button>

      {open && expandable && (
        <div className="plan-step-detail">
          <StepDetail step={step} client={client} />
        </div>
      )}
    </div>
  );
}
