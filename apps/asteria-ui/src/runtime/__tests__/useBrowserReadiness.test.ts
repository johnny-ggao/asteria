import { describe, expect, test } from "bun:test";
import { renderHook, waitFor } from "@testing-library/react";
import type { ApiClient } from "../apiClient";
import { useBrowserReadiness, type BrowserReadiness } from "../useBrowserReadiness";

// NOTE: this suite uses dependency injection (the hook's `apiClient` option)
// rather than mocking the RuntimeProvider module. Mocking that shared internal
// module pollutes bun's suite-wide module registry and breaks unrelated tests
// that depend on the real useApiClient. Injection keeps the test hermetic.

interface FakeGetTracker {
  client: ApiClient;
  calls: () => number;
}

/**
 * makeFakeClient — minimal ApiClient whose get() returns the queued
 * readiness responses (last response repeats once exhausted), tracking the
 * call count so tests can assert polling started/stopped.
 */
function makeFakeClient(responses: BrowserReadiness[]): FakeGetTracker {
  let count = 0;
  const get = (async (_path: string) => {
    const idx = Math.min(count, responses.length - 1);
    count += 1;
    return responses[idx];
  }) as ApiClient["get"];
  const client = {
    base: "http://127.0.0.1:9999",
    token: "tok",
    get,
    post: (async () => undefined) as ApiClient["post"],
    postForm: (async () => undefined) as ApiClient["postForm"],
    put: (async () => undefined) as ApiClient["put"],
    patch: (async () => undefined) as ApiClient["patch"],
    delete: (async () => undefined) as ApiClient["delete"],
  } satisfies ApiClient;
  return { client, calls: () => count };
}

describe("useBrowserReadiness", () => {
  test("apiClient null returns {readiness:null,error:null} without throwing", () => {
    const { result } = renderHook(() =>
      useBrowserReadiness({ apiClient: null, pollIntervalMs: 20 }),
    );
    expect(result.current.readiness).toBeNull();
    expect(result.current.error).toBeNull();
    expect(typeof result.current.retry).toBe("function");
  });

  test("polling picks up a later 'ready' flip after 'setting_up'", async () => {
    const fake = makeFakeClient([
      { ready: false, state: "setting_up" },
      { ready: false, state: "setting_up" },
      { ready: false, state: "setting_up" },
      { ready: true, state: "ready" },
    ]);
    const { result } = renderHook(() =>
      useBrowserReadiness({ apiClient: fake.client, pollIntervalMs: 60 }),
    );

    // The initial fetch surfaces the in-progress state before any flip.
    await waitFor(
      () => {
        expect(result.current.readiness?.state).toBe("setting_up");
      },
      { timeout: 1000 },
    );

    // A later poll picks up the ready flip without an app restart (D-15-06).
    await waitFor(
      () => {
        expect(result.current.readiness?.ready).toBe(true);
        expect(result.current.readiness?.state).toBe("ready");
      },
      { timeout: 2000 },
    );
  });

  test("polling stops once a terminal state is reached", async () => {
    const fake = makeFakeClient([
      { ready: false, state: "setting_up" },
      { ready: true, state: "ready" },
    ]);
    renderHook(() => useBrowserReadiness({ apiClient: fake.client, pollIntervalMs: 30 }));

    await waitFor(
      () => {
        // Initial fetch (setting_up) + the poll that returns ready = 2 calls.
        expect(fake.calls()).toBeGreaterThanOrEqual(2);
      },
      { timeout: 1000 },
    );

    const callsAtTerminal = fake.calls();
    // Wait several poll windows; no further fetches should fire.
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(fake.calls()).toBe(callsAtTerminal);
  });

  test("retry() triggers an immediate refetch", async () => {
    const fake = makeFakeClient([{ ready: false, state: "unavailable", reason: "offline" }]);
    const { result } = renderHook(() =>
      useBrowserReadiness({ apiClient: fake.client, pollIntervalMs: 10_000 }),
    );

    await waitFor(
      () => {
        expect(result.current.readiness?.state).toBe("unavailable");
      },
      { timeout: 1000 },
    );

    const before = fake.calls();
    result.current.retry();

    await waitFor(
      () => {
        expect(fake.calls()).toBeGreaterThan(before);
      },
      { timeout: 1000 },
    );
  });

  test("a persistent connection-layer failure never surfaces as error (cold-start window stays blank, no red block)", async () => {
    // The sharp repro: backend not yet accepting connections, so every poll's
    // fetch throws a bare TypeError ("Load failed") with no HTTP status. `error`
    // must stay null the whole time so SetupGate renders nothing during the
    // cold-start window instead of the red 环境设置遇到问题 block.
    const get = (async () => {
      throw new TypeError("Load failed");
    }) as ApiClient["get"];
    const client = { ...makeFakeClient([]).client, get } satisfies ApiClient;

    const { result } = renderHook(() =>
      useBrowserReadiness({ apiClient: client, pollIntervalMs: 20 }),
    );

    // Let the initial fetch + several interval polls fire and all fail.
    await new Promise((resolve) => setTimeout(resolve, 120));
    expect(result.current.error).toBeNull();
    expect(result.current.readiness).toBeNull();
  });

  test("connection-layer failure (no HTTP status) is NOT surfaced as error — startup race stays silent and keeps polling", async () => {
    // Repro of the SetupGate "环境设置遇到问题: Load failed" race: while the
    // Python backend is still cold-starting (~1.25s measured) it has not bound
    // its socket, so fetch throws a bare TypeError (WebKit "Load failed") with
    // no HTTP status. That is "not ready yet", not a hard error — it must NOT
    // paint the red 环境设置遇到问题 block. The hook keeps polling and the next
    // post-startup poll resolves cleanly.
    let count = 0;
    const get = (async () => {
      count += 1;
      if (count <= 3) {throw new TypeError("Load failed");}
      return { ready: false, state: "setting_up" } as BrowserReadiness;
    }) as ApiClient["get"];
    const client = { ...makeFakeClient([]).client, get } satisfies ApiClient;

    const { result } = renderHook(() =>
      useBrowserReadiness({ apiClient: client, pollIntervalMs: 20 }),
    );

    // A later poll (after the backend accepts) surfaces setting_up cleanly...
    await waitFor(
      () => {
        expect(result.current.readiness?.state).toBe("setting_up");
      },
      { timeout: 2000 },
    );
    // ...and the connection failures never leaked into `error`.
    expect(result.current.error).toBeNull();
  });

  test("a real HTTP error (carries a numeric status) IS surfaced as error", async () => {
    // Guard the other side: an ApiError with a real HTTP status (backend
    // returned 4xx/5xx) is a genuine failure and must still drive the red block.
    const get = (async () => {
      throw Object.assign(new Error("provision crashed"), {
        code: "internal" as const,
        status: 500,
      });
    }) as ApiClient["get"];
    const client = { ...makeFakeClient([]).client, get } satisfies ApiClient;

    const { result } = renderHook(() =>
      useBrowserReadiness({ apiClient: client, pollIntervalMs: 10_000 }),
    );

    await waitFor(
      () => {
        expect(result.current.error?.status).toBe(500);
      },
      { timeout: 1000 },
    );
  });
});
