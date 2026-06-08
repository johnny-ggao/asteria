/**
 * Tests for apiClient AbortSignal pass-through (GAP-5 fix).
 *
 * Verifies that opts.signal is propagated to fetch RequestInit.signal, and
 * that aborted requests throw the expected AbortError so callers can use
 * controller.signal.aborted to discriminate cancellation from real failure.
 *
 * Background: PageConv eager-create useEffect uses AbortController in cleanup
 * to cancel in-flight POST /v1/conversations during React 18 StrictMode
 * double-mount. Without signal propagation here, the cleanup is a no-op and
 * orphan conversations accumulate server-side.
 * See: .planning/backlog/pageconv-eager-create-server-orphan.md
 */
import { test, expect } from "bun:test";
import { createApiClient } from "../apiClient";

const rt = { gateway: { port: 4099 }, token: "tok" };

test("apiClient.post passes opts.signal into fetch RequestInit", async () => {
  let capturedSignal: AbortSignal | null = null;
  const mockFetch: typeof fetch = async (_input, init) => {
    capturedSignal = (init?.signal as AbortSignal | null) ?? null;
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  const client = createApiClient(rt, { fetch: mockFetch });
  const controller = new AbortController();

  await client.post("/v1/conversations", { agentId: "a", id: "conv-x" }, { signal: controller.signal });

  expect(capturedSignal).toBe(controller.signal);
});

test("apiClient.post without opts does NOT set signal (back-compat)", async () => {
  let capturedSignal: AbortSignal | null | undefined = "untouched" as never;
  const mockFetch: typeof fetch = async (_input, init) => {
    capturedSignal = init?.signal ?? null;
    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const client = createApiClient(rt, { fetch: mockFetch });
  await client.post("/v1/conversations", { agentId: "a", id: "conv-y" });

  expect(capturedSignal).toBeNull();
});

test("apiClient.post propagates AbortError when fetch is aborted", async () => {
  const mockFetch: typeof fetch = (_input, init) => {
    // Simulate fetch honoring the signal: reject with AbortError immediately
    // if the caller has already aborted; otherwise hang forever (we abort
    // right after calling .post so this branch fires).
    return new Promise((_resolve, reject) => {
      const signal = init?.signal;
      if (signal?.aborted) {
        const err = new Error("aborted");
        err.name = "AbortError";
        reject(err);
        return;
      }
      signal?.addEventListener("abort", () => {
        const err = new Error("aborted");
        err.name = "AbortError";
        reject(err);
      });
    });
  };

  const client = createApiClient(rt, { fetch: mockFetch });
  const controller = new AbortController();
  const promise = client.post("/v1/conversations", {}, { signal: controller.signal });
  controller.abort();

  try {
    await promise;
    throw new Error("should have thrown");
  } catch (err) {
    expect((err as Error).name).toBe("AbortError");
    expect(controller.signal.aborted).toBe(true);
  }
});

test("apiClient.get accepts opts.signal (interface symmetry)", async () => {
  let capturedSignal: AbortSignal | null = null;
  const mockFetch: typeof fetch = async (_input, init) => {
    capturedSignal = (init?.signal as AbortSignal | null) ?? null;
    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const client = createApiClient(rt, { fetch: mockFetch });
  const controller = new AbortController();
  await client.get("/v1/agents", { signal: controller.signal });

  expect(capturedSignal).toBe(controller.signal);
});

test("apiClient.get bubbles a connection-layer fetch rejection verbatim — NO numeric http status attached", async () => {
  // Contract the SetupGate readiness race fix depends on: when the backend has
  // not bound its socket yet, fetch rejects (WebKit "Load failed") and the
  // client must bubble it as-is, WITHOUT wrapping into an ApiError carrying a
  // numeric status. That statuslessness is exactly how useBrowserReadiness
  // distinguishes a cold-start race (keep polling, no red block) from a real
  // 4xx/5xx (surface the error). Guards against a future refactor that wraps
  // network failures and silently reintroduces the "环境设置遇到问题" flash.
  const mockFetch: typeof fetch = async () => {
    throw new TypeError("Load failed");
  };
  const client = createApiClient(rt, { fetch: mockFetch });

  try {
    await client.get("/v1/browser/readiness");
    throw new Error("should have thrown");
  } catch (err) {
    expect((err as Error).message).toBe("Load failed");
    expect(typeof (err as { status?: unknown }).status).not.toBe("number");
  }
});
