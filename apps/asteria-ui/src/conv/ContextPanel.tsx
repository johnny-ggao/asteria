/**
 * ContextPanel.tsx
 *
 * The D-10 read-only `/context` 诊断面板, keyed to the active conversation.
 * Consumes the Plan-04 extended ConversationContextResponse (summary + budget +
 * skill index + retained turns) via useConversationContext and renders exactly
 * four mutually-exclusive states per 21-UI-SPEC.md: Loading / Empty / Loaded /
 * Error. Read-only: the only interaction is the 刷新上下文 secondary action.
 *
 * Layering: presentational only. It does NOT parse raw wire beyond the typed
 * ConversationContextResponse (T-21-05-03 immutable rendering) and never logs —
 * load failures surface as inline state (T-21-05-01); failures are never
 * surfaced via a transient notification. Accent (--brand / --status-warning)
 * appears ONLY on the budget meter fill; all other surfaces use neutral tokens.
 */

import { useState, useCallback } from "react";
import { RefreshCw } from "lucide-react";
import { useConversationContext } from "./runtime/useConversationContext";
import type { ConversationContextResponse } from "../api/conversations";
import { MessageResponse } from "../components/ai-elements";
import type { ApiClient } from "../runtime/apiClient";

export interface ContextPanelProps {
  apiClient: ApiClient | null;
  conversationId: string | null;
}

const COPY = {
  title: "上下文诊断",
  refresh: "刷新上下文",
  summary: "历史摘要",
  budget: "预算明细",
  skills: "技能索引",
  retained: "保留轮次",
  emptyHeading: "暂无上下文数据",
  emptyBody: "该会话尚未触发上下文组装。发送一条消息后，摘要、预算与技能索引将在此显示。",
  emptySummary: "历史尚未超出预算，无需摘要。",
  emptySkills: "当前会话无已安装技能。",
  error: "无法加载上下文诊断。请稍后重试，或检查会话是否仍然存在。",
} as const;

/** A 200-OK fresh conversation: no summary, no raw items, no skills. */
function isEmptyContext(data: ConversationContextResponse): boolean {
  return data.summary === "" && data.rawItemCount === 0 && data.skillIndex.length === 0;
}

function formatTokens(n: number): string {
  return n.toLocaleString("en-US");
}

// ─── Sub-views ────────────────────────────────────────────────────────────────

function PanelHeader({ onRefresh }: { onRefresh: () => void }) {
  return (
    <div className="context-panel-header">
      <h2 className="context-panel-title">{COPY.title}</h2>
      <button
        type="button"
        className="context-panel-refresh"
        onClick={onRefresh}
        title={COPY.refresh}
        aria-label={COPY.refresh}
      >
        <RefreshCw size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

function SkeletonRows({ count }: { count: number }) {
  return (
    <div className="context-skeleton" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="context-skeleton-row" />
      ))}
    </div>
  );
}

function BudgetMeter({ budget }: { budget: ConversationContextResponse["budget"] }) {
  const over = budget.usedTokens > budget.budgetTokens;
  const denom = budget.budgetTokens > 0 ? budget.budgetTokens : 1;
  const pct = Math.min(100, Math.round((budget.usedTokens / denom) * 100));
  return (
    <div className="context-budget">
      <div className={`context-budget-track${over ? " over" : ""}`}>
        <div className="context-budget-fill" style={{ width: `${pct}%` }} />
      </div>
      <dl className="context-budget-stats">
        <div className="context-budget-stat">
          <dt>已用</dt>
          <dd className="context-mono">{formatTokens(budget.usedTokens)}</dd>
        </div>
        <div className="context-budget-stat">
          <dt>预算</dt>
          <dd className="context-mono">{formatTokens(budget.budgetTokens)}</dd>
        </div>
        <div className="context-budget-stat">
          <dt>窗口</dt>
          <dd className="context-mono">{formatTokens(budget.windowTokens)}</dd>
        </div>
      </dl>
    </div>
  );
}

function LoadedBody({ data }: { data: ConversationContextResponse }) {
  return (
    <div className="context-panel-body">
      <section className="context-section">
        <h3 className="context-section-title">{COPY.summary}</h3>
        {data.summary === "" ? (
          <p className="context-empty-note">{COPY.emptySummary}</p>
        ) : (
          <div className="context-summary">
            <MessageResponse>{data.summary}</MessageResponse>
          </div>
        )}
      </section>

      <section className="context-section">
        <h3 className="context-section-title">{COPY.budget}</h3>
        <BudgetMeter budget={data.budget} />
      </section>

      <section className="context-section">
        <h3 className="context-section-title">{COPY.skills}</h3>
        {data.skillIndex.length === 0 ? (
          <p className="context-empty-note">{COPY.emptySkills}</p>
        ) : (
          <ul className="context-skill-list">
            {data.skillIndex.map((skill) => (
              <li key={skill.name} className="context-skill-row">
                <span className="context-skill-name">{skill.name}</span>
                <span className="context-skill-when">{skill.whenToUse}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="context-section">
        <h3 className="context-section-title">{COPY.retained}</h3>
        <div className="context-stat">
          <span className="context-mono context-stat-value">{data.retainedTurns.count}</span>
          <span className="context-stat-label">轮</span>
        </div>
      </section>
    </div>
  );
}

// ─── Panel ──────────────────────────────────────────────────────────────────

export function ContextPanel({ apiClient, conversationId }: ContextPanelProps) {
  const [reloadKey, setReloadKey] = useState(0);
  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);

  const { data, loading, error } = useConversationContext({
    apiClient,
    conversationId,
    reloadKey,
  });

  // State precedence: Loading → Error → Empty → Loaded. Exactly one renders.
  let content: React.ReactNode;
  if (loading) {
    content = (
      <div className="context-panel-body" data-state="loading">
        <SkeletonRows count={3} />
        <SkeletonRows count={2} />
        <SkeletonRows count={2} />
      </div>
    );
  } else if (error) {
    content = (
      <div className="context-panel-error" role="alert" data-state="error">
        <p className="context-error-copy">{error}</p>
        <button
          type="button"
          className="context-error-action"
          onClick={refresh}
        >
          <RefreshCw size={14} aria-hidden="true" />
          <span>{COPY.refresh}</span>
        </button>
      </div>
    );
  } else if (!data || isEmptyContext(data)) {
    content = (
      <div className="context-panel-empty" data-state="empty">
        <h3 className="context-empty-heading">{COPY.emptyHeading}</h3>
        <p className="context-empty-body">{COPY.emptyBody}</p>
      </div>
    );
  } else {
    content = <LoadedBody data={data} />;
  }

  return (
    <div className="context-panel">
      <PanelHeader onRefresh={refresh} />
      {content}
    </div>
  );
}
