/**
 * PageConv.multiturn.test.tsx
 *
 * Bug 1 + Bug 2 end-to-end regression. Real wire frames via parseRunEventFrame.
 * Stateful fetch mock emulates gateway persistence:
 *   POST /v1/conversations         → creates a conversation
 *   POST /v1/workflows             → persists the user message server-side
 *   GET  /v1/conversations/:id/messages → returns all persisted messages
 *   GET  /v1/conversations/:id          → returns conversation metadata
 *   GET  /v1/workflows/:id/events       → SSE: workflow.created → workflow.sdk.text_delta → workflow.sdk.completed
 *
 * SSE fixture uses REAL gateway wire shape (2026-05-19):
 *   - event: field matches JSON type field (workflow.created / workflow.sdk.text_delta / workflow.sdk.completed)
 *   - JSON has workflowRunId (not runId); normalizeRunEvents.ts promotes workflowRunId → runId (OQ-4)
 *   - text delta in payload.text; lifted to event.text by WORKFLOW_WIRE_LIFT_KEYS
 *   - final text in payload.finalText; lifted to event.finalText by WORKFLOW_WIRE_LIFT_KEYS
 *   - exercises parseRunEventFrame alias+lift path — the path real conv-SSE bugs live in
 *
 * Known limitation documented: identical repeated user text across turns is
 * reconciled by content membership (server has no client id). The reconcile
 * predicate is correct for the multi-turn happy path; duplicate user text across
 * distinct turns is a deferred protocol enhancement (idempotency key).
 */

import { render, waitFor, fireEvent } from "@testing-library/react";
import { test, expect, describe, beforeEach, afterEach } from "bun:test";
import { RuntimeContext } from "../../runtime/runtimeContext";
import { createApiClient } from "../../runtime/apiClient";
import type { ReactNode } from "react";
import { PageConv } from "../PageConv";

// PageConv renders useConversationRun without a `fetch:` override, so
// sseStream calls the global fetch. We replace globalThis.fetch for each
// test so the SSE path is intercepted by our stateful mock.
const _nativeFetch = globalThis.fetch;

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

/**
 * 404 for a not-yet-persisted conversation. Mirrors the real backend: a
 * client-generated conversationId has no stored row until the first message is
 * sent (lazy-create), so GET metadata/messages return 404 until then.
 */
function notFound(): Response {
  return new Response(
    JSON.stringify({ code: "conversation.not_found", message: "no conversation" }),
    { status: 404, headers: { "content-type": "application/json" } },
  );
}

function sseResponse(frames: string[]): Response {
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    start(c) {
      for (const f of frames) {c.enqueue(enc.encode(f));}
      c.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "content-type": "text/event-stream" },
  });
}

function makeClient(fetchMock: typeof fetch) {
  return createApiClient(
    { gateway: { port: 9000 }, token: "test-token-1234567890123456789012345678901234567890" },
    { fetch: fetchMock },
  );
}

/**
 * Stateful gateway mock: persisted message log grows as runs are created.
 *
 * Models the real lazy-create contract: a conversation is NOT persisted until
 * the frontend POSTs /v1/conversations (which happens on the first send via
 * ensureServerConversationCreated). Before that, GET metadata/messages 404.
 * The conversationId is whatever the client generated — the mock echoes it
 * back rather than hard-coding "conv-mt", so it works regardless of whether
 * the page eager-creates or lazy-creates.
 *
 * `counts.postConv` tracks how many times the conversation was persisted, so
 * tests can assert the lazy invariant (0 before first send, 1 after).
 */
function gatewayMock() {
  const messages: Array<{
    id: string;
    conversationId: string;
    role: string;
    content: string;
    runId: string | null;
    createdAt: string;
    attachments: never[];
  }> = [];
  let runSeq = 0;
  // null until POST /v1/conversations persists the (client-generated) id.
  let cid: string | null = null;
  const counts = { postConv: 0 };

  const convMeta = (id: string) => ({
    id,
    agentId: "agent-x",
    title: "多轮会话",
    permissionMode: "default",
    workingDirectory: null,
    createdAt: "2026-05-19T00:00:00Z",
    updatedAt: "2026-05-19T00:00:00Z",
    pinned: false,
    archived: false,
  });

  const fetchMock = (async (url: string, init?: RequestInit) => {
    const u = String(url);

    // POST /v1/conversations — persist conversation with the client-supplied id
    if (u.includes("/v1/conversations") && init?.method === "POST" && !u.includes("/v1/workflows")) {
      const body = JSON.parse(String(init.body ?? "{}")) as { id?: string };
      cid = body.id ?? "conv-mt";
      counts.postConv += 1;
      return jsonResponse(convMeta(cid));
    }

    // GET /v1/skills (return empty list)
    if (u.includes("/v1/skills")) {
      return jsonResponse({ items: [] });
    }

    // GET /v1/model-settings (mock a configured model config to bypass noModelConfigured upfront check)
    if (u.includes("/v1/model-settings")) {
      return jsonResponse({
        connections: [
          {
            id: "openai",
            authProfiles: [{ status: "configured" }],
          },
        ],
        defaultModel: { connectionId: "openai", model: "gpt-4" },
      });
    }

    // POST /v1/workflows — create run, persists user message
    if (u.includes("/v1/workflows") && init?.method === "POST" && !u.includes("/events")) {
      const body = JSON.parse(String(init.body ?? "{}")) as { input: string };
      const rid = "r" + runSeq;
      // Gateway persists the user message at workflow-create time.
      messages.push({
        id: "u" + runSeq,
        conversationId: cid ?? "conv-mt",
        role: "user",
        content: body.input,
        runId: rid,
        createdAt: `2026-05-19T00:00:0${runSeq}Z`,
        attachments: [],
      });
      runSeq += 1;
      return jsonResponse({
        run: {
          id: rid,
          conversationId: cid ?? "conv-mt",
          agentId: "agent-x",
          workspaceId: null,
          tier: "direct",
          status: "running",
          input: body.input,
          createdAt: "2026-05-19T00:00:00Z",
          updatedAt: "2026-05-19T00:00:00Z",
        },
        message: {
          id: "u" + (runSeq - 1),
          conversationId: cid ?? "conv-mt",
          role: "user",
          content: body.input,
          createdAt: "2026-05-19T00:00:00Z",
          updatedAt: "2026-05-19T00:00:00Z",
        },
        eventStreamUrl: `/v1/workflows/${rid}/events`,
      });
    }

    // GET /v1/workflows/:id/events — SSE stream (real gateway wire shape)
    if (u.includes("/events")) {
      const rid = u.match(/workflows\/(r\d+)\/events/)?.[1] ?? "r0";
      const n = rid.replace("r", "");
      const reply = "助手回复" + n;
      // On completion, gateway persists the assistant message.
      messages.push({
        id: "a" + n,
        conversationId: cid ?? "conv-mt",
        role: "assistant",
        content: reply,
        runId: rid,
        createdAt: `2026-05-19T00:00:1${n}Z`,
        attachments: [],
      });
      // Real gateway wire frames:
      //   event: field = JSON type field (per gateway SSE writer)
      //   workflowRunId (not runId) — normalizeRunEvents promotes it (OQ-4)
      //   text in payload.text (lifted to event.text via WORKFLOW_WIRE_LIFT_KEYS)
      //   finalText in payload.finalText (lifted to event.finalText via WORKFLOW_WIRE_LIFT_KEYS)
      return sseResponse([
        `id:0\nevent:workflow.created\ndata:${JSON.stringify({ id: `wfe-${n}-0`, workflowRunId: rid, stage: "state", type: "workflow.created", source: "vulture", payload: {}, seq: 0, createdAt: "2026-05-19T00:00:00Z" })}\n\n`,
        `id:1\nevent:workflow.sdk.text_delta\ndata:${JSON.stringify({ id: `wfe-${n}-1`, workflowRunId: rid, stage: "execution", type: "workflow.sdk.text_delta", source: "sdk", payload: { text: reply }, seq: 1, createdAt: "2026-05-19T00:00:01Z" })}\n\n`,
        `id:2\nevent:workflow.sdk.completed\ndata:${JSON.stringify({ id: `wfe-${n}-2`, workflowRunId: rid, stage: "execution", type: "workflow.sdk.completed", source: "sdk", payload: { finalText: reply }, seq: 2, createdAt: "2026-05-19T00:00:02Z" })}\n\n`,
      ]);
    }

    // GET /v1/conversations/:id/active-skill — no pin
    if (u.includes("/active-skill")) {
      return jsonResponse({ skillName: null });
    }

    // GET /v1/conversations/:id/messages — 404 until persisted
    if (u.includes("/messages")) {
      if (cid === null) {return notFound();}
      return jsonResponse({ items: messages.slice() });
    }

    // GET /v1/conversations/:id (metadata) — 404 until persisted
    if (u.includes("/v1/conversations/")) {
      if (cid === null) {return notFound();}
      return jsonResponse(convMeta(cid));
    }

    return jsonResponse({});
  }) as typeof fetch;

  return { fetchMock, counts };
}

function makeWrapper(fetchMock: typeof fetch) {
  const apiClient = makeClient(fetchMock);
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <RuntimeContext.Provider
        value={{
          apiClient,
          profile: null,
          agents: [{ id: "agent-x", name: "测试助手", model: "m" }],
          bootstrapped: true,
          error: null,
        }}
      >
        {children}
      </RuntimeContext.Provider>
    );
  };
}

let _savedLocation: typeof window.location | null = null;
let _currentFetchMock: (typeof fetch) | null = null;

beforeEach(() => {
  if (_savedLocation === null) {
    _savedLocation = window.location;
  }
  Object.defineProperty(window, "location", {
    value: { ...(_savedLocation ?? window.location), search: "" },
    writable: true,
    configurable: true,
  });
  // Restore native fetch (will be set per-test via installFetchMock)
  globalThis.fetch = _nativeFetch;
  _currentFetchMock = null;
});

afterEach(() => {
  if (_savedLocation !== null) {
    Object.defineProperty(window, "location", {
      value: _savedLocation,
      writable: true,
      configurable: true,
    });
  }
  // Restore native fetch after each test
  globalThis.fetch = _nativeFetch;
  _currentFetchMock = null;
});

/**
 * Install fetchMock as globalThis.fetch for the current test.
 * PageConv's useConversationRun calls sseStream without a custom fetch,
 * so the SSE path uses globalThis.fetch directly.
 */
function installFetchMock(fetchMock: typeof fetch) {
  _currentFetchMock = fetchMock;
  globalThis.fetch = fetchMock;
}

/** Helper: find the Composer textarea and send a message via Enter key. */
function sendMessage(container: HTMLElement, text: string) {
  const textarea = container.querySelector("textarea") as HTMLTextAreaElement;
  fireEvent.change(textarea, { target: { value: text } });
  fireEvent.keyDown(textarea, { key: "Enter", shiftKey: false });
}

describe("PageConv lazy-create", () => {
  test("opening a conversation does NOT persist it; first send persists exactly once", async () => {
    const { fetchMock: fm, counts } = gatewayMock();
    installFetchMock(fm);
    const { container } = render(<PageConv onNav={() => {}} />, {
      wrapper: makeWrapper(fm),
    });

    // Conversation mounted and ready to type into…
    await waitFor(() => expect(container.querySelector(".conv-topbar")).toBeTruthy(), {
      timeout: 5000,
    });
    // …but NOT yet persisted server-side (no ghost row).
    expect(counts.postConv).toBe(0);

    sendMessage(container, "第一条消息");
    await waitFor(() => expect(container.textContent).toContain("助手回复0"), { timeout: 5000 });

    // The first send is what persists the conversation — exactly once.
    expect(counts.postConv).toBe(1);
  });

  test("a second send in the same conversation does NOT persist again", async () => {
    const { fetchMock: fm, counts } = gatewayMock();
    installFetchMock(fm);
    const { container } = render(<PageConv onNav={() => {}} />, {
      wrapper: makeWrapper(fm),
    });
    await waitFor(() => expect(container.querySelector(".conv-topbar")).toBeTruthy(), {
      timeout: 5000,
    });

    sendMessage(container, "第一条");
    await waitFor(() => expect(container.textContent).toContain("助手回复0"), { timeout: 5000 });
    sendMessage(container, "第二条");
    await waitFor(() => expect(container.textContent).toContain("助手回复1"), { timeout: 5000 });

    expect(counts.postConv).toBe(1);
  });
});

describe("PageConv multi-turn (Bug 1 + Bug 2)", () => {
  test("turn 1: user bubble shows immediately AND reply accumulates AND completes", async () => {
    const { fetchMock: fm } = gatewayMock();
    installFetchMock(fm);
    const { container } = render(<PageConv onNav={() => {}} />, {
      wrapper: makeWrapper(fm),
    });

    // Wait for topbar (conversation created and mounted)
    await waitFor(() => expect(container.querySelector(".conv-topbar")).toBeTruthy(), {
      timeout: 5000,
    });

    sendMessage(container, "第一条消息");

    // User bubble visible immediately (optimistic) — BEFORE the run completes.
    await waitFor(() => expect(container.textContent).toContain("第一条消息"), { timeout: 5000 });

    // Reply accumulates and completes.
    await waitFor(() => expect(container.textContent).toContain("助手回复0"), { timeout: 5000 });
  });

  test("completed turn 1 stays in the visible thread (does not disappear)", async () => {
    const { fetchMock: fm } = gatewayMock();
    installFetchMock(fm);
    const { container } = render(<PageConv onNav={() => {}} />, {
      wrapper: makeWrapper(fm),
    });

    await waitFor(() => expect(container.querySelector(".conv-topbar")).toBeTruthy(), {
      timeout: 5000,
    });

    sendMessage(container, "保留消息");

    await waitFor(() => expect(container.textContent).toContain("助手回复0"), { timeout: 5000 });

    // After completion + refetch, BOTH user and assistant are still visible.
    expect(container.textContent).toContain("保留消息");
    expect(container.textContent).toContain("助手回复0");
  });

  test("BUG2 E2E: second send actually starts a new run and produces a second reply", async () => {
    const { fetchMock: fm } = gatewayMock();
    installFetchMock(fm);
    const { container } = render(<PageConv onNav={() => {}} />, {
      wrapper: makeWrapper(fm),
    });

    await waitFor(() => expect(container.querySelector(".conv-topbar")).toBeTruthy(), {
      timeout: 5000,
    });

    sendMessage(container, "第一条");
    await waitFor(() => expect(container.textContent).toContain("助手回复0"), { timeout: 5000 });

    sendMessage(container, "第二条");
    await waitFor(() => expect(container.textContent).toContain("助手回复1"), { timeout: 5000 });

    // Multi-turn thread: all four messages present, in order, no loss.
    const text = container.textContent ?? "";
    expect(text).toContain("第一条");
    expect(text).toContain("助手回复0");
    expect(text).toContain("第二条");
    expect(text).toContain("助手回复1");
    expect(text.indexOf("第一条")).toBeLessThan(text.indexOf("第二条"));
    expect(text.indexOf("助手回复0")).toBeLessThan(text.indexOf("助手回复1"));
  });

  test("no-dup: assistant reply for a completed turn is not rendered twice", async () => {
    const { fetchMock: fm } = gatewayMock();
    installFetchMock(fm);
    const { container } = render(<PageConv onNav={() => {}} />, {
      wrapper: makeWrapper(fm),
    });

    await waitFor(() => expect(container.querySelector(".conv-topbar")).toBeTruthy(), {
      timeout: 5000,
    });

    sendMessage(container, "唯一");

    await waitFor(() => expect(container.textContent).toContain("助手回复0"), { timeout: 5000 });

    // Exactly one occurrence of the assistant reply (live-run block gated off after done + refetch).
    const occurrences = (container.textContent ?? "").split("助手回复0").length - 1;
    expect(occurrences).toBe(1);
  });
});
