/**
 * PageConv.readPath.test.tsx
 *
 * Task 1b TDD tests: OQ-1 conv READ path.
 *
 * Verifies:
 *  (i)  non-fidelity path calls listMessages and renders real messages
 *  (ii) empty messages → EmptyState rendered (not demo turns)
 *  (iii) title comes from real conversation (not hardcoded demo title)
 *  (iv) ?fidelity=default still renders DEMO_TURNS (no regression)
 *  (v)  ?fidelity=running-plan still renders mock turns (no regression)
 */

import { render, waitFor, fireEvent } from "@testing-library/react";
import { test, expect, describe, beforeEach, afterEach } from "bun:test";
import { RuntimeContext } from "../../runtime/runtimeContext";
import { createApiClient } from "../../runtime/apiClient";
import type { ReactNode } from "react";
import { PageConv } from "../PageConv";

// ─── Fixture helpers ──────────────────────────────────────────────────────────

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function makeUserMessage(id: string, text: string) {
  return {
    id,
    conversationId: "conv-real",
    role: "user",
    content: text,
    runId: null,
    createdAt: "2026-05-19T00:00:00Z",
    attachments: [],
  };
}

function makeAssistantMessage(id: string, text: string) {
  return {
    id,
    conversationId: "conv-real",
    role: "assistant",
    content: text,
    runId: "run-1",
    createdAt: "2026-05-19T00:00:01Z",
    attachments: [],
  };
}

function makeAssistantMessageWithTokenTotal(id: string, text: string, tokenTotal: number) {
  return {
    ...makeAssistantMessage(id, text),
    tokenTotal,
  };
}

function makeConversation(id: string, title: string) {
  return {
    id,
    agentId: "agent-x",
    title,
    permissionMode: "default",
    workingDirectory: null,
    createdAt: "2026-05-19T00:00:00Z",
    updatedAt: "2026-05-19T00:00:00Z",
    pinned: false,
    archived: false,
  };
}

/** Build an ApiClient backed by an injected fetch mock. */
function makeClient(fetchMock: typeof fetch) {
  return createApiClient(
    { gateway: { port: 9000 }, token: "test-token-1234567890123456789012345678901234567890" },
    { fetch: fetchMock },
  );
}

/**
 * Wrapper that provides a RuntimeContext with:
 * - a real apiClient (backed by fetchMock)
 * - a single agent (id: "agent-x")
 * - conversationId pre-seeded so create() is bypassed (create returns conv-real)
 */
function makeWrapper(fetchMock: typeof fetch) {
  const apiClient = makeClient(fetchMock);
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <RuntimeContext.Provider
        value={{
          apiClient,
          profile: null,
          agents: [{ id: "agent-x", name: "测试助手" }],
          bootstrapped: true,
          error: null,
        }}
      >
        {children}
      </RuntimeContext.Provider>
    );
  };
}

// Save the original window.location so we can restore it after all tests
// in this file. The defineProperty calls below replace window.location with a
// plain-object snapshot. Without restoration, subsequent test files that rely
// on a live Location object (e.g. AgentDetailRouting) get a stale plain object
// whose hash property is a plain string — causing hash routing to break.
let _savedLocation: typeof window.location | null = null;

beforeEach(() => {
  // Capture the current (real or already-snapshotted) location first time only
  if (_savedLocation === null) {
    _savedLocation = window.location;
  }
  // Reset location search to non-fidelity between tests
  Object.defineProperty(window, "location", {
    value: { ...(_savedLocation ?? window.location), search: "" },
    writable: true,
    configurable: true,
  });
});

afterEach(() => {
  // Restore the real Location object after each test so sibling/later files
  // are not affected by the plain-object snapshot.
  if (_savedLocation !== null) {
    Object.defineProperty(window, "location", {
      value: _savedLocation,
      writable: true,
      configurable: true,
    });
  }
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("PageConv read path (OQ-1b)", () => {
  test("(i) non-fidelity path renders real messages from listMessages", async () => {
    const msgs = [
      makeUserMessage("m1", "真实用户消息内容"),
      makeAssistantMessage("m2", "真实助手回复内容"),
    ];
    const fetchMock = ((url: string) => {
      const u = String(url);
      if (u.includes("/v1/conversations") && u.includes("/messages")) {
        return jsonResponse({ items: msgs });
      }
      if (u.includes("/v1/conversations/conv-real") && !u.includes("/messages")) {
        return jsonResponse(makeConversation("conv-real", "真实会话标题"));
      }
      // create conversation (POST /v1/conversations)
      return jsonResponse(makeConversation("conv-real", "真实会话标题"));
    }) as typeof fetch;

    const { container } = render(<PageConv onNav={() => {}} />, {
      wrapper: makeWrapper(fetchMock),
    });

    // After async load, real messages should appear
    await waitFor(
      () => {
        expect(container.textContent).toContain("真实用户消息内容");
      },
      { timeout: 5000 },
    );
    expect(container.textContent).toContain("真实助手回复内容");

    // DEMO_TURNS text must NOT be visible on the default (non-fidelity) path
    expect(container.textContent).not.toContain("帮我梳理 Vulture 的设计语言");
  });

  test("non-fidelity history renders assistant tokenTotal footer", async () => {
    const msgs = [
      makeUserMessage("m1", "真实用户消息内容"),
      makeAssistantMessageWithTokenTotal("m2", "真实助手回复内容", 2412),
    ];
    const fetchMock = ((url: string) => {
      const u = String(url);
      if (u.includes("/v1/conversations") && u.includes("/messages")) {
        return jsonResponse({ items: msgs });
      }
      if (u.includes("/v1/conversations/conv-real") && !u.includes("/messages")) {
        return jsonResponse(makeConversation("conv-real", "真实会话标题"));
      }
      return jsonResponse(makeConversation("conv-real", "真实会话标题"));
    }) as typeof fetch;

    const { container } = render(<PageConv onNav={() => {}} />, {
      wrapper: makeWrapper(fetchMock),
    });

    await waitFor(
      () => {
        expect(container.textContent).toContain("真实助手回复内容");
      },
      { timeout: 5000 },
    );

    const tokensEl = container.querySelector(".msg-actions-tokens");
    expect(tokensEl).toBeTruthy();
    expect(tokensEl!.textContent).toContain("2.4k");
    expect(tokensEl!.querySelector(".unit")?.textContent).toBe("tok");
  });

  test("(ii) empty conversation shows EmptyState, not demo turns", async () => {
    const fetchMock = ((url: string) => {
      const u = String(url);
      if (u.includes("/messages")) {return jsonResponse({ items: [] });}
      return jsonResponse(makeConversation("conv-real", "空会话"));
    }) as typeof fetch;

    const { container } = render(<PageConv onNav={() => {}} />, {
      wrapper: makeWrapper(fetchMock),
    });

    await waitFor(
      () => {
        expect(container.querySelector(".state-slice.is-empty")).toBeTruthy();
      },
      { timeout: 5000 },
    );

    // Demo turns must not appear
    expect(container.textContent).not.toContain("帮我梳理 Vulture 的设计语言");
  });

  test("(iii) topbar title shows real conversation title, not hardcoded demo title", async () => {
    const fetchMock = ((url: string) => {
      const u = String(url);
      if (u.includes("/messages")) {return jsonResponse({ items: [] });}
      return jsonResponse(makeConversation("conv-real", "我的真实会话标题XYZ"));
    }) as typeof fetch;

    const { container } = render(<PageConv onNav={() => {}} />, {
      wrapper: makeWrapper(fetchMock),
    });

    await waitFor(
      () => {
        const topbar = container.querySelector(".conv-topbar");
        expect(topbar?.textContent).toContain("我的真实会话标题XYZ");
      },
      { timeout: 5000 },
    );

    // Hardcoded demo title must not appear
    expect(container.textContent).not.toContain("Vulture 设计语言梳理");
  });

  test("(iv) ?fidelity=default still renders DEMO_TURNS (no regression)", async () => {
    Object.defineProperty(window, "location", {
      value: { ...window.location, search: "?fidelity=default" },
      writable: true,
      configurable: true,
    });

    // fetch should NOT be called for fidelity path
    const fetchMock = (() => {
      throw new Error("fetch should not be called in fidelity mode");
    }) as unknown as typeof fetch;

    const { container } = render(<PageConv onNav={() => {}} />, {
      wrapper: makeWrapper(fetchMock),
    });

    // DEMO_TURNS content should be present
    expect(container.textContent).toContain("帮我梳理 Vulture 的设计语言");
  });

  test("(v) ?fidelity=running-plan still renders mock turns (no regression)", async () => {
    Object.defineProperty(window, "location", {
      value: { ...window.location, search: "?fidelity=running-plan" },
      writable: true,
      configurable: true,
    });

    const fetchMock = (() => {
      throw new Error("fetch should not be called in fidelity mode");
    }) as unknown as typeof fetch;

    const { container } = render(<PageConv onNav={() => {}} />, {
      wrapper: makeWrapper(fetchMock),
    });

    expect(container.textContent).toContain("帮我梳理 Vulture 的设计语言");
  });

  test("(vii) selecting a different agent starts a new client-side conversation (OQ-A=A1)", async () => {
    const messageConvIds = new Set<string>();
    let createCount = 0;
    const fetchMock = ((url: string, init?: RequestInit) => {
      const u = String(url);
      if (u.includes("/v1/conversations") && init?.method === "POST") {
        createCount += 1;
        const body = JSON.parse(String(init?.body ?? "{}")) as { id?: string; agentId?: string };
        const id = body.id ?? `conv-created-${createCount}`;
        return jsonResponse({
          ...makeConversation(id, "会话"),
          agentId: body.agentId ?? "a1",
        });
      }
      const msgMatch = u.match(/\/v1\/conversations\/([^/?]+)\/messages/);
      if (msgMatch) {
        messageConvIds.add(msgMatch[1]);
        return jsonResponse({ items: [] });
      }
      const getMatch = u.match(/\/v1\/conversations\/([^/?]+)(?:\?|$)/);
      if (getMatch) {return jsonResponse(makeConversation(getMatch[1], "会话"));}
      return jsonResponse({ items: [] });
    }) as typeof fetch;

    const apiClient = makeClient(fetchMock);
    const Wrapper = function Wrapper({ children }: { children: import("react").ReactNode }) {
      return (
        <RuntimeContext.Provider
          value={{
            apiClient,
            profile: null,
            agents: [
              { id: "a1", name: "智能体A", model: "m1" },
              { id: "a2", name: "智能体B", model: "m2" },
            ],
            bootstrapped: true,
            error: null,
          }}
        >
          {children}
        </RuntimeContext.Provider>
      );
    };

    const { container } = render(<PageConv onNav={() => {}} />, { wrapper: Wrapper });

    // Initial mount: one conversation established (client-generated id).
    await waitFor(() => expect(messageConvIds.size).toBe(1), { timeout: 5000 });
    const firstConvId = Array.from(messageConvIds)[0];

    // Open the empty-hero agent picker and select 智能体B.
    const heroPicker = container.querySelector(".conv-agent-picker-hero");
    expect(heroPicker).toBeTruthy();
    fireEvent.click(heroPicker!);

    const agentB = Array.from(container.querySelectorAll(".conv-agent-dialog-item")).find(
      (el) => el.textContent?.includes("智能体B"),
    );
    expect(agentB).toBeTruthy();
    fireEvent.click(agentB!);

    // Switching agents must start a NEW conversation: a second, distinct
    // client-generated conversationId is fetched for history.
    await waitFor(() => expect(messageConvIds.size).toBe(2), { timeout: 5000 });
    const ids = Array.from(messageConvIds);
    expect(ids[1]).not.toBe(firstConvId);
    expect(ids.every((id) => id.startsWith("conv-"))).toBe(true);
  });

  test("(viii) opening existing conversationId loads history without create()", async () => {
    const msgs = [
      makeUserMessage("m1", "历史用户消息"),
      makeAssistantMessage("m2", "历史助手回复"),
    ];
    const fetchMock = ((url: string, init?: RequestInit) => {
      const u = String(url);
      if (u.includes("/messages")) {return jsonResponse({ items: msgs });}
      if (u.includes("/v1/conversations/conv-from-history")) {
        return jsonResponse(makeConversation("conv-from-history", "历史会话标题"));
      }
      if (u.includes("/v1/conversations") && init?.method === "POST") {
        throw new Error("create should not be called when conversationId is seeded");
      }
      return jsonResponse({ items: [] });
    }) as typeof fetch;

    const { container } = render(
      <PageConv onNav={() => {}} conversationId="conv-from-history" />,
      { wrapper: makeWrapper(fetchMock) },
    );

    await waitFor(
      () => {
        expect(container.textContent).toContain("历史用户消息");
        expect(container.textContent).toContain("历史助手回复");
      },
      { timeout: 5000 },
    );
    expect(container.textContent).toContain("历史会话标题");
  });

  test("(vi) EmptyState renders real agent name from bootstrap (not hardcoded 研发协作员)", async () => {
    const apiClient = makeClient(((url: string) => {
      const u = String(url);
      if (u.includes("/messages")) {return jsonResponse({ items: [] });}
      return jsonResponse(makeConversation("conv-real", "空会话"));
    }) as typeof fetch);

    // Render with a distinctive agent name (not 研发协作员)
    const Wrapper = function Wrapper({ children }: { children: import("react").ReactNode }) {
      return (
        <RuntimeContext.Provider
          value={{
            apiClient,
            profile: null,
            agents: [{ id: "rev-agent", name: "代码审查官", model: "claude-sonnet-4.5" }],
            bootstrapped: true,
            error: null,
          }}
        >
          {children}
        </RuntimeContext.Provider>
      );
    };

    const { container } = render(<PageConv onNav={() => {}} />, { wrapper: Wrapper });

    // Wait for empty state to appear and the hero avatar picker to use the real agent name.
    await waitFor(
      () => {
        const slice = container.querySelector(".state-slice.is-empty");
        expect(slice).toBeTruthy();
        const picker = slice?.querySelector(".conv-agent-picker-hero");
        expect(picker).toBeTruthy();
        expect(picker!.getAttribute("aria-label")).toContain("代码审查官");
      },
      { timeout: 5000 },
    );

    // Hardcoded name must not appear
    expect(container.textContent).not.toContain("研发协作员");
  });

  test("(vii) ModelPicker shows the active agent default model before any override", async () => {
    const apiClient = makeClient(((url: string) => {
      const u = String(url);
      if (u.includes("/v1/model-settings")) {
        return jsonResponse({
          connections: [
            {
              id: "anthropic",
              name: "Anthropic",
              kind: "anthropic",
              enabled: true,
              models: [
                {
                  id: "claude-sonnet-4.5",
                  modelRef: "anthropic/claude-sonnet-4.5",
                  name: "Claude Sonnet 4.5",
                  reasoning: true,
                  input: ["text"],
                },
              ],
              authProfiles: [{ status: "configured" }],
              authOrder: [],
            },
          ],
        });
      }
      if (u.includes("/v1/skills")) {
        return jsonResponse({ items: [] });
      }
      return jsonResponse({ items: [] });
    }) as typeof fetch);

    const Wrapper = function Wrapper({ children }: { children: ReactNode }) {
      return (
        <RuntimeContext.Provider
          value={{
            apiClient,
            profile: null,
            agents: [{ id: "rev-agent", name: "代码审查官", model: "claude-sonnet-4.5" }],
            bootstrapped: true,
            error: null,
          }}
        >
          {children}
        </RuntimeContext.Provider>
      );
    };

    const { container } = render(<PageConv onNav={() => {}} initialAgentId="rev-agent" />, {
      wrapper: Wrapper,
    });

    await waitFor(
      () => {
        const trigger = container.querySelector(".cbtn.cbtn-model");
        expect(trigger).toBeTruthy();
        expect(trigger!.textContent).toContain("Claude Sonnet 4.5");
        expect(trigger!.textContent).not.toContain("选择模型");
      },
      { timeout: 5000 },
    );
  });
});
