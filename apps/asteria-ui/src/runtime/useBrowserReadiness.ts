import { useCallback, useEffect, useRef, useState } from "react";
import { useApiClient } from "./RuntimeProvider";
import type { ApiClient, ApiError } from "./apiClient";

/**
 * Browser readiness signal, mirrored from the backend
 * GET /v1/browser/readiness response (Plan 15-02).
 *
 * - setting_up: Chrome is provisioning in the background (non-blocking)
 * - ready: provisioning complete; web-browsing capability is usable
 * - unavailable: provisioning failed (e.g. offline); `reason` carries a
 *   backend-supplied, already-redacted diagnostic string
 */
export interface BrowserReadiness {
  ready: boolean;
  state: "setting_up" | "ready" | "unavailable";
  reason?: string;
}

export interface UseBrowserReadinessResult {
  readiness: BrowserReadiness | null;
  error: ApiError | null;
  retry: () => void;
}

export interface UseBrowserReadinessOptions {
  /**
   * Poll cadence (ms) while provisioning is in progress. Defaults to 3000.
   * Overridable so tests can drive the interval deterministically without
   * waiting on the production cadence.
   */
  pollIntervalMs?: number;
  /**
   * Optional apiClient injection. Production callers omit this and the hook
   * reads the client from RuntimeContext via useApiClient. Tests inject a fake
   * client directly so they never have to mock the RuntimeProvider module —
   * mocking that shared internal module pollutes the suite-wide module registry
   * (mirrors the dependency-injection pattern in useGatewayBootstrap).
   */
  apiClient?: ApiClient | null;
}

/** Poll cadence while provisioning is in progress (D-15-06 live re-eval). */
const DEFAULT_POLL_INTERVAL_MS = 3000;

/** A terminal readiness state stops polling. */
function isTerminal(state: BrowserReadiness["state"]): boolean {
  return state === "ready" || state === "unavailable";
}

/**
 * useBrowserReadiness — polls GET /v1/browser/readiness via the runtime
 * apiClient until a terminal state (ready/unavailable), then stops.
 *
 * Backend-only carrier: the readiness signal lives on the HTTP endpoint, NOT
 * the RuntimeDescriptor — honoring the backend-only invariant and supporting
 * D-15-06 live re-eval (the surface clears on the next read when readiness
 * flips to ready).
 *
 * While the apiClient is null (descriptor unresolved) the hook returns
 * { readiness: null, error: null } and does not throw.
 */
export function useBrowserReadiness(
  options: UseBrowserReadinessOptions = {},
): UseBrowserReadinessResult {
  const pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
  const contextClient = useApiClient();
  // Injected client (tests) takes precedence; production reads from context.
  const apiClient = options.apiClient !== undefined ? options.apiClient : contextClient;
  const [readiness, setReadiness] = useState<BrowserReadiness | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  // Bump to force an immediate refetch (used by the 重试设置 button).
  const [retryNonce, setRetryNonce] = useState(0);

  const clientRef = useRef<ApiClient | null>(apiClient);
  clientRef.current = apiClient;

  const retry = useCallback(() => {
    // WR-05: actually re-kick backend provisioning, not just re-read the cached
    // terminal state. POST /v1/browser/readiness/retry resets the backend to
    // setting_up and re-runs the install; bumping the nonce then resumes polling
    // (which had stopped at the unavailable terminal state) so the surface can
    // flip to ready/unavailable on the next poll. Best-effort: bump regardless of
    // the POST result so a transient POST failure still resumes the read loop.
    const client = clientRef.current;
    if (client) {
      void client.post("/v1/browser/readiness/retry", {}).catch(() => {});
    }
    setRetryNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!apiClient) {
      // Descriptor not resolved yet — inert, no fetch, no throw.
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    function stopPolling(): void {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    }

    async function fetchOnce(): Promise<void> {
      const client = clientRef.current;
      if (!client) {return;}
      try {
        const next = await client.get<BrowserReadiness>("/v1/browser/readiness");
        if (cancelled) {return;}
        setReadiness(next);
        setError(null);
        if (isTerminal(next.state)) {
          stopPolling();
        }
      } catch (e) {
        if (cancelled) {return;}
        // A connection-layer failure (fetch throws a bare TypeError "Load failed"
        // with no HTTP status) means the backend has not bound its socket yet
        // during cold-start (~1.25s window) — that is "not ready", not a hard
        // error. Surfacing it painted a red 环境设置遇到问题 block on every launch.
        // Keep polling silently; the next post-startup poll resolves cleanly.
        // Only an ApiError carrying a numeric HTTP status (backend actually
        // returned 4xx/5xx) is a genuine failure worth showing.
        if (typeof (e as Partial<ApiError>).status === "number") {
          setError(e as ApiError);
        }
      }
    }

    void fetchOnce();
    timer = setInterval(() => {
      void fetchOnce();
    }, pollIntervalMs);

    return () => {
      cancelled = true;
      stopPolling();
    };
  }, [apiClient, retryNonce, pollIntervalMs]);

  return { readiness, error, retry };
}
