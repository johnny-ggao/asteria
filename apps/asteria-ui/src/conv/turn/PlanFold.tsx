/**
 * PlanFold — collapsible execution plan summary.
 *
 * Design source: .design-handoff/project/shared/turn-block.jsx (MsgTurn / PlanFold section)
 *                .design-handoff/project/shared/conv-extra-4.css (turn-plan rules)
 *
 * Behaviour (chat6 final, "安静不炫技"):
 *  - Collapsed: single-line "✓ 执行计划 · N 步 · M 工具调用 · 用时"
 *  - Running: orange spinner, auto-expanded, title appends "· <step> …", meta = "done/total 步"
 *  - Reply done → parent re-renders with status=done; component collapses (controlled
 *    via defaultOpen=false when not running)
 *  - No card chrome: no background, border, radius, shadow
 *  - Pure view — zero run-state ownership
 *
 * S2b: InlineStep replaced by PlanStep (per-kind detail expand).
 */

import { useState } from "react";
import { PlanStep as PlanStepRow } from "./PlanStep";
import type { PlanFoldProps, PlanStep } from "./types";

// ─── SVG icon helpers (fold-level only) ──────────────────────────────────────

function IconDoneRing() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="8" cy="8" r="6.5" strokeWidth="1.2" />
      <path d="M5 8.2l2 2 4-4.5" strokeWidth="1.6" />
    </svg>
  );
}

function IconChev() {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 10 10"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 2l3 3-3 3" />
    </svg>
  );
}

function IconClock() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="6" />
      <path d="M8 4.5v3.5l2.5 1.5" />
    </svg>
  );
}

// ─── Tally helpers ────────────────────────────────────────────────────────────

function calcTally(steps: PlanStep[]) {
  const n = steps.length;
  const tools = steps.reduce((acc, s) => {
    if (s.kind === "tool" || s.kind === "edit" || s.kind === "websearch") {return acc + 1;}
    if (s.kind === "parallel") {return acc + 1;} // simplified; S2b refines per-tool count
    return acc;
  }, 0);
  const runningStep = steps.find((s) => s.state === "running");
  const doneCount = steps.filter((s) => s.state === "done").length;
  return { n, tools, runningStep, doneCount };
}

const STEP_DEFAULT_LABEL: Record<string, string> = {
  think: "思考",
  tool: "工具调用",
  parallel: "并行调用",
  subagent: "子智能体",
  retry: "重试",
  todo: "任务清单",
  websearch: "联网搜索",
  edit: "编辑文件",
  approval: "等待确认",
  notice: "运行提示",
};

// InlineStep replaced by PlanStep (S2b) — per-kind detail expand implemented.

// ─── PlanFold ─────────────────────────────────────────────────────────────────

export function PlanFold({ steps, status, duration, defaultOpen, client }: PlanFoldProps) {
  const isRunning = status === "running";
  const isError = status === "error";
  const hasPlan = steps.length > 0;

  const [open, setOpen] = useState<boolean>(
    defaultOpen !== undefined ? defaultOpen : isRunning,
  );

  if (!hasPlan) {return null;}

  const tally = calcTally(steps);

  const planCls = [
    "turn-plan",
    `is-${status}`,
    open ? "is-open" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const runningStepLabel =
    tally.runningStep?.label ||
    STEP_DEFAULT_LABEL[tally.runningStep?.kind ?? ""] ||
    "准备中";

  return (
    <div className={planCls}>
      <button
        className="turn-plan-head"
        type="button"
        onClick={() => setOpen((o) => !o)}
      >
        {/* Icon: spinner (running) | warn (error) | done-ring (done) */}
        <span className="turn-plan-icon">
          {isRunning ? (
            <span className="turn-plan-spin" />
          ) : isError ? (
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 1l7 13H1z" /><path d="M8 6v3M8 11v.5" />
            </svg>
          ) : (
            <IconDoneRing />
          )}
        </span>

        {/* Title */}
        <span className="turn-plan-title">
          {isRunning ? (
            <>
              执行计划
              <span className="turn-plan-active">
                {" · "}
                {runningStepLabel}
                <span className="turn-plan-dots">…</span>
              </span>
            </>
          ) : (
            "执行计划"
          )}
        </span>

        {/* Meta */}
        <span className="turn-plan-meta">
          {isRunning ? (
            <span>
              {tally.doneCount} / {tally.n} 步
            </span>
          ) : (
            <>
              {tally.n} 步
              {tally.tools > 0 && (
                <>
                  <span className="d"> · </span>
                  {tally.tools} 工具调用
                </>
              )}
            </>
          )}
          {duration && (
            <span className="turn-plan-duration">
              <IconClock />
              <span className="meta-mono">{duration}</span>
            </span>
          )}
        </span>

        <span className="turn-plan-chev">
          <IconChev />
        </span>
      </button>

      {open && (
        <div className="turn-plan-body">
          {steps.map((step, i) => (
            <PlanStepRow
              key={i}
              step={step}
              isLast={i === steps.length - 1}
              client={client}
            />
          ))}
        </div>
      )}
    </div>
  );
}
