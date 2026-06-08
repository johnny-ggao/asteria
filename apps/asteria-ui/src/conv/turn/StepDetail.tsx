/**
 * StepDetail — per-kind expanded detail panel.
 *
 * Design source: .design-handoff/project/shared/turn-block.jsx StepDetail
 *                .design-handoff/project/shared/conv-extra-4.css plan-step-detail rules
 *
 * Rendered inline inside .plan-step-detail when a PlanStep is open.
 * No card decoration, no portal — inline expand (Path A ratified architecture).
 *
 * Kind → detail mapping:
 *   think    → .plan-step-prose (step.detail text)
 *   tool     → .plan-step-tool: ps-section + ps-pre for args + optional result
 *   edit     → same as tool (diff-style +/- content shown in result)
 *   parallel → .plan-step-parallel: flat .plan-step-parallel-item grid rows
 *   retry    → .plan-step-retry: .ps-retry-row chain with status chips
 *   todo     → .plan-step-todo ul: .ps-todo-item with done/active/pending states
 *   websearch → .plan-step-web: query pre + .plan-step-web-list results
 *   subagent → SubagentPanel (full impl landed in S3)
 *   approval → .plan-step-approval: warning border + command + allow/deny buttons
 */

import { useState } from "react";
import { SubagentPanel } from "../atoms/SubagentPanel";
import { workflowsApi } from "../../api/workflows";
import type { ApiClient } from "../../runtime/apiClient";
import type { PlanStep } from "./types";

interface StepDetailProps {
  step: PlanStep;
  client?: ApiClient;
}

// ─── Think ────────────────────────────────────────────────────────────────────

function ThinkDetail({ step }: { step: PlanStep }) {
  return (
    <div className="plan-step-prose">
      {step.detail || ""}
    </div>
  );
}

// ─── Tool / Edit ──────────────────────────────────────────────────────────────

function ToolDetail({ step }: { step: PlanStep }) {
  const defaultArgs = step.target ? `{ "path": "${step.target}" }` : "{}";
  return (
    <div className="plan-step-tool">
      <div className="ps-section">参数</div>
      <pre className="ps-pre">{step.args || defaultArgs}</pre>
      {step.result && (
        <>
          <div className="ps-section">结果</div>
          <pre className="ps-pre">{step.result}</pre>
        </>
      )}
    </div>
  );
}

// ─── Parallel ─────────────────────────────────────────────────────────────────

function ParallelDetail({ step }: { step: PlanStep }) {
  const tools = step.tools ?? [];
  return (
    <div className="plan-step-parallel">
      {tools.map((t, i) => (
        <div key={i} className="plan-step-parallel-item">
          <span className="ps-tool-name">{t.name}</span>
          <span className="ps-tool-arg meta-mono">{t.arg}</span>
          <span className="ps-tool-meta meta-mono">{t.latency}</span>
        </div>
      ))}
    </div>
  );
}

// ─── Retry ────────────────────────────────────────────────────────────────────

function RetryDetail({ step }: { step: PlanStep }) {
  const attempts = step.attempts ?? [];
  return (
    <div className="plan-step-retry">
      {attempts.map((a, i) => (
        <div key={i} className={`ps-retry-row is-${a.status}`}>
          <span className="ps-retry-idx meta-mono">#{i + 1}</span>
          <span className={`ps-retry-status is-${a.status}`}>{a.status}</span>
          <span className="ps-retry-reason">{a.reason}</span>
          <span className="ps-retry-dt meta-mono">{a.dt}</span>
        </div>
      ))}
      {step.finalNote && (
        <div className="ps-retry-note">{step.finalNote}</div>
      )}
    </div>
  );
}

// ─── Todo ─────────────────────────────────────────────────────────────────────

function TodoDetail({ step }: { step: PlanStep }) {
  const items = step.items ?? [];
  return (
    <ul className="plan-step-todo">
      {items.map((it, i) => (
        <li key={i} className={`ps-todo-item is-${it.state}`}>
          <span className="ps-todo-box">
            {it.state === "done" && "✓"}
            {it.state === "active" && <span className="ps-todo-spin" />}
          </span>
          <span className="ps-todo-text">{it.text}</span>
          {it.note && (
            <span className="ps-todo-note meta-mono">{it.note}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

// ─── Websearch ────────────────────────────────────────────────────────────────

function WebsearchDetail({ step }: { step: PlanStep }) {
  const results = step.results ?? [];
  return (
    <div className="plan-step-web">
      <div className="ps-section">查询</div>
      <pre className="ps-pre">{step.query || ""}</pre>
      {results.length > 0 && (
        <>
          <div className="ps-section">结果 · {results.length} 条</div>
          <div className="plan-step-web-list">
            {results.map((r, i) => (
              <div key={i} className="ps-web-row">
                <span
                  className="ps-web-fav"
                  style={{ background: r.fav ?? "var(--border-strong)" }}
                />
                <span className="ps-web-title">{r.title}</span>
                <span className="ps-web-host meta-mono">{r.host}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Approval ────────────────────────────────────────────────────────────────

function ApprovalDetail({ step, client }: { step: PlanStep; client?: ApiClient }) {
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = !!(client && step.runId && step.callId);

  async function handleApprove() {
    if (!canSubmit) {
      setError("审批信息缺失，请刷新页面后重试");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await workflowsApi.approve(client!, step.runId!, {
        callId: step.callId!,
        decision: "allow",
      });
      setSubmitted(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPending(false);
    }
  }

  async function handleDeny() {
    if (!canSubmit) {
      setError("审批信息缺失，请刷新页面后重试");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await workflowsApi.approve(client!, step.runId!, {
        callId: step.callId!,
        decision: "deny",
      });
      setSubmitted(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="plan-step-approval">
      <pre className="ps-pre">{step.args || ""}</pre>
      {submitted ? (
        <div className="ps-approval-submitted">已提交，等待执行...</div>
      ) : (
        <div className="ps-approval-actions">
          <button
            className="ps-approval-btn is-allow"
            type="button"
            onClick={handleApprove}
            disabled={pending || step.state === "done"}
          >
            {pending ? "提交中..." : "允许"}
          </button>
          <button
            className="ps-approval-btn is-deny"
            type="button"
            onClick={handleDeny}
            disabled={pending || step.state === "done"}
          >
            拒绝
          </button>
        </div>
      )}
      {error && (
        <div className="msg-error mt-2 text-xs text-destructive">{error}</div>
      )}
    </div>
  );
}

// ─── Main StepDetail dispatcher ───────────────────────────────────────────────

export function StepDetail({ step, client }: StepDetailProps) {
  if (step.kind === "subagent") {
    return (
      <SubagentPanel
        agent={step.agent}
        task={step.task}
        note={step.note}
        status={step.status}
      />
    );
  }

  // Generic prose fallback (also handles think with detail)
  if (step.detail) {
    return <ThinkDetail step={step} />;
  }

  switch (step.kind) {
    case "think":
      return <ThinkDetail step={step} />;
    case "tool":
    case "edit":
      return <ToolDetail step={step} />;
    case "parallel":
      return <ParallelDetail step={step} />;
    case "retry":
      return <RetryDetail step={step} />;
    case "todo":
      return <TodoDetail step={step} />;
    case "websearch":
      return <WebsearchDetail step={step} />;
    case "approval":
      return <ApprovalDetail step={step} client={client} />;
    default:
      return null;
  }
}
