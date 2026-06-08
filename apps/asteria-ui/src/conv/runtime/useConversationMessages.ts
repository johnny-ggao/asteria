/**
 * useConversationMessages.ts
 *
 * Loads real conversation message history on mount.
 *
 * Data flow:
 *   conversationsApi.listMessages → MessageDto[] → adapt → HistoricalTurn[]
 *   conversationsApi.get → ConversationDto → real title
 *
 * For assistant messages that carry MessageDto.parts, the plan is reconstructed
 * via messagePartsToPlan (history path, distinct from the live SSE path).
 * Duration comes from MessageDto.runDurationMs. Token footer data comes from
 * MessageDto.tokenTotal, reconstructed from the completed event usage.
 *
 * Hook is inert (returns empty state, no fetch) when apiClient or conversationId
 * is null — same guard style as useConversationRun.
 */

import { useState, useEffect } from "react";
import { conversationsApi } from "../../api/conversations";
import type { ApiClient } from "../../runtime/apiClient";
import { messagePartsToPlan } from "./messagePartsToPlan";
import type { PlanStep } from "../turn/types";

// ─── Turn view model (minimal, matches PageConv renderer expectations) ─────────

export interface HistoricalTurn {
  id: string;
  side: "user" | "assist";
  userText?: string;
  replyText?: string;
  /** Always "done" for historical (completed) turns. */
  status: "done";
  /**
   * Reconstructed plan steps from MessageDto.parts (history path).
   * Undefined when the message has no parts (older messages or user turns).
   */
  plan?: PlanStep[];
  /**
   * Human-readable run duration, e.g. "2.4s" or "800ms".
   * Derived from MessageDto.runDurationMs. Undefined when not available.
   */
  duration?: string;
  /**
   * Total token count for the assistant turn, shown in the done footer.
   * Derived from MessageDto.tokenTotal. Undefined when not available.
   */
  tokenTotal?: number;
}

// ─── Local helpers ────────────────────────────────────────────────────────────

/**
 * Format a millisecond duration into a human-readable string.
 * Mirrors partsToTurnProps.ts:653-657 exactly (local copy; do not cross-import
 * — 1e-F live path is frozen).
 */
function formatDuration(ms: number): string {
  if (ms < 1000) {return `${ms}ms`;}
  const seconds = Math.round(ms / 100) / 10;
  return `${seconds}s`;
}

// ─── Hook interface ───────────────────────────────────────────────────────────

export interface UseConversationMessagesOptions {
  apiClient: ApiClient | null;
  conversationId: string | null;
  /** Bump to force a refetch (e.g. when a run completes). 0/undefined = no extra refetch. */
  reloadKey?: number;
}

export interface UseConversationMessagesResult {
  /** Adapted historical turns, ready for PageConv rendering. */
  turns: HistoricalTurn[];
  /** Real conversation title from GET /v1/conversations/:id. Null when not yet loaded. */
  title: string | null;
  /** True while the initial fetch is in flight. */
  loading: boolean;
  /** Error message if the fetch failed. Null on success. */
  error: string | null;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useConversationMessages(
  opts: UseConversationMessagesOptions,
): UseConversationMessagesResult {
  const { apiClient, conversationId, reloadKey } = opts;

  const [turns, setTurns] = useState<HistoricalTurn[]>([]);
  const [title, setTitle] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Guard: inert when no client or no conversation
    if (!apiClient || !conversationId) {return;}

    let cancelled = false;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        // Fetch messages and conversation metadata in parallel
        const [messages, conv] = await Promise.all([
          conversationsApi.listMessages(apiClient, conversationId),
          conversationsApi.get(apiClient, conversationId),
        ]);

        if (cancelled) {return;}

        // Adapt MessageDto[] → HistoricalTurn[]
        const adapted = messages.map((msg): HistoricalTurn => {
          if (msg.role === "user") {
            return {
              id: msg.id,
              side: "user",
              userText: msg.content,
              status: "done",
            };
          }
          // assistant / system → treat as assist turn
          const { plan } = messagePartsToPlan(msg.parts, msg.runId ?? undefined);
          return {
            id: msg.id,
            side: "assist",
            replyText: msg.content,
            status: "done",
            plan: plan.length > 0 ? plan : undefined,
            duration: typeof msg.runDurationMs === "number" ? formatDuration(msg.runDurationMs) : undefined,
            tokenTotal: typeof msg.tokenTotal === "number" ? msg.tokenTotal : undefined,
          };
        });

        setTurns(adapted);
        setTitle(conv.title ?? null);
      } catch (err) {
        if (cancelled) {return;}
        // A 404 means there is no server-side history for this conversation yet:
        // the Python backend has no /v1/conversations route, and freshly
        // client-generated conversationIds have no stored messages. Treat that as
        // an empty (not failed) history so the page does not surface a spurious
        // "加载会话历史失败" before the first turn lands. Real errors still surface.
        const status = (err as { status?: number } | null)?.status;
        if (status === 404) {
          setTurns([]);
          setTitle(null);
          setError(null);
          return;
        }
        console.error("[useConversationMessages] failed to load history:", err);
        setError(err instanceof Error ? err.message : "加载会话历史失败");
        setTurns([]);
      } finally {
        if (!cancelled) {setLoading(false);}
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [apiClient, conversationId, reloadKey]);

  return { turns, title, loading, error };
}
