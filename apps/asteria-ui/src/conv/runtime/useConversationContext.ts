/**
 * useConversationContext.ts
 *
 * Read-only, conversation-scoped fetch hook for the `/context` diagnostic panel
 * (D-10). Mirrors useConversationMessages' data-flow shape (inert guard,
 * data/loading/error state, useEffect + cancelled cleanup, reloadKey-driven
 * refetch) but deliberately DROPS its logging deviation: per the UI-SPEC the
 * panel surfaces failures as inline state only — never a log, never a toast.
 *
 * Data flow:
 *   conversationsApi.context → ConversationContextResponse (typed wire contract
 *   already extended in Plan 04: summary + budget + skillIndex + retainedTurns).
 *
 * The hook is inert (returns empty state, no fetch) when apiClient or
 * conversationId is null — same guard style as useConversationMessages.
 *
 * Fresh-conversation handling: Plan 04's backend returns 200 with empty values
 * (summary === "", rawItemCount === 0, empty skillIndex) for a conversation that
 * has not yet triggered context assembly — that is the primary "empty" case and
 * lands in `data` (not an error). A 404 (no such route / stale id) is likewise
 * treated as empty (data stays null, error stays null), not a failure.
 */

import { useState, useEffect } from "react";
import { conversationsApi } from "../../api/conversations";
import type { ConversationContextResponse } from "../../api/conversations";
import type { ApiClient } from "../../runtime/apiClient";

// ─── Hook interface ───────────────────────────────────────────────────────────

export interface UseConversationContextOptions {
  apiClient: ApiClient | null;
  conversationId: string | null;
  /** Bump to force a refetch (e.g. when the 刷新上下文 action fires). */
  reloadKey?: number;
}

export interface UseConversationContextResult {
  /** The materialized diagnostic view, or null before the first successful load. */
  data: ConversationContextResponse | null;
  /** True while a fetch is in flight. */
  loading: boolean;
  /** Inline error message (中文) if the fetch failed. Null on success / empty. */
  error: string | null;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useConversationContext(
  opts: UseConversationContextOptions,
): UseConversationContextResult {
  const { apiClient, conversationId, reloadKey } = opts;

  const [data, setData] = useState<ConversationContextResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Guard: inert when no client or no conversation.
    if (!apiClient || !conversationId) {return;}

    let cancelled = false;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const result = await conversationsApi.context(apiClient, conversationId);
        if (cancelled) {return;}
        setData(result);
        setError(null);
      } catch (err) {
        if (cancelled) {return;}
        // A 404 means the conversation has no context route/record yet — treat as
        // empty (not failed) so the panel renders its empty state, not an error.
        const status = (err as { status?: number } | null)?.status;
        if (status === 404) {
          setData(null);
          setError(null);
          return;
        }
        // Real failure → inline error state only. NEVER log to the console
        // (project rule + UI-SPEC: inline state is the contract, no log, no toast).
        setData(null);
        setError("无法加载上下文诊断。请稍后重试，或检查会话是否仍然存在。");
      } finally {
        if (!cancelled) {setLoading(false);}
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [apiClient, conversationId, reloadKey]);

  return { data, loading, error };
}
