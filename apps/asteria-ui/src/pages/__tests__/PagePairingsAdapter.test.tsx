/**
 * PagePairingsAdapter tests (B-4 TDD) — assert OQ-4 honest-trim contract:
 *
 * (i)  pairingToEntry does NOT produce `last`; granted rows do NOT render 最后活跃.
 * (ii) PAIRINGS_CHAN_DEFS uses real ChannelId enum (telegram/feishu/weixin),
 *      so a live weixin pairing matches a tab and a glyph.
 * (iii) `agent` chip label comes from useBootstrap().agents display names, not raw agentId.
 *
 * These tests must FAIL before the implementation is changed (RED step).
 */

import { render, waitFor, fireEvent } from "@testing-library/react";
import { test, expect, describe } from "bun:test";
import { PagePairings } from "../PagePairings";
import { RuntimeContext } from "../../runtime/runtimeContext";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeApiClient(paired: object[], pending: object[]) {
  return {
    get: async (p: string) => {
      if (p === "/v1/im/pairings") {return { paired, pending };}
      return {};
    },
    post: async () => ({}),
    postForm: async () => ({}),
    put: async () => ({}),
    patch: async () => ({}),
    delete: async () => {},
    base: "http://127.0.0.1:9000",
    token: "test-token",
  } as any;
}

const MOCK_AGENTS = [
  { id: "agent-telegram-bot", name: "Telegram 助手", permissions: [], skills: [] },
  { id: "agent-weixin-bot",   name: "微信小助手",    permissions: [], skills: [] },
];

function renderWithRuntime(
  paired: object[],
  pending: object[],
  agents = MOCK_AGENTS,
) {
  const apiClient = makeApiClient(paired, pending);
  return render(
    <RuntimeContext.Provider
      value={{
        apiClient,
        profile: null,
        agents,
        bootstrapped: true,
        error: null,
      }}
    >
      <PagePairings onNav={() => {}} />
    </RuntimeContext.Provider>,
  );
}

// ─── (i) pairingToEntry: no `last`, no "最后活跃" in granted rows ──────────────

describe("pairingToEntry: no last field, no 最后活跃 rendering", () => {
  test("granted section does NOT render the text '最后活跃' for live data", async () => {
    const livePaired = [
      {
        id: "g-live-1",
        peer: { kind: "user", id: "tg-user-1", displayName: "真实用户" },
        channelId: "telegram",
        agentId: "agent-telegram-bot",
        conversationId: "conv-1",
        profileId: "prof-1",
        createdAt: Date.now() - 86400_000 * 5,
      },
    ];

    const { container } = renderWithRuntime(livePaired, []);

    await waitFor(() => {
      const names = Array.from(container.querySelectorAll(".set2-row-name"))
        .map((el) => el.textContent ?? "");
      expect(names.some((n) => n.includes("真实用户"))).toBe(true);
    }, { timeout: 3000 });

    // After live data renders, "最后活跃" must NOT appear anywhere
    const grantedSection = container.querySelectorAll(".pair-section")[1];
    expect(grantedSection.textContent).not.toContain("最后活跃");
  });

  test("granted section does NOT render '.pair-row-last' element in live data", async () => {
    const livePaired = [
      {
        id: "g-live-2",
        peer: { kind: "group", id: "tg-group-1", displayName: "真实群组" },
        channelId: "feishu",
        agentId: "agent-telegram-bot",
        conversationId: "conv-2",
        profileId: "prof-1",
        createdAt: Date.now() - 86400_000 * 2,
      },
    ];

    const { container } = renderWithRuntime(livePaired, []);

    await waitFor(() => {
      const names = Array.from(container.querySelectorAll(".set2-row-name"))
        .map((el) => el.textContent ?? "");
      expect(names.some((n) => n.includes("真实群组"))).toBe(true);
    }, { timeout: 3000 });

    // pair-row-last element must be absent
    const rowLast = container.querySelector(".pair-row-last");
    expect(rowLast).toBeNull();
  });
});

// ─── (ii) Real ChannelId: telegram/feishu/weixin tabs + glyphs ───────────────

describe("PAIRINGS_CHAN_DEFS uses real ChannelId enum (telegram/feishu/weixin)", () => {
  test("tabs include telegram, feishu, weixin — NOT dingtalk or wechat", async () => {
    const { container } = renderWithRuntime([], []);

    const tabTexts = Array.from(container.querySelectorAll(".conn-tab"))
      .map((t) => t.textContent ?? "");

    // Real channels must be present
    expect(tabTexts.some((t) => t.includes("Telegram"))).toBe(true);
    expect(tabTexts.some((t) => t.includes("飞书"))).toBe(true);
    expect(tabTexts.some((t) => t.includes("微信"))).toBe(true);

    // Old demo channels must NOT be present
    expect(tabTexts.some((t) => t.includes("钉钉"))).toBe(false);
  });

  test("weixin pairing gets a glyph (.pair-row-ch with SVG) — channelId weixin resolves", async () => {
    const livePaired = [
      {
        id: "wx-live",
        peer: { kind: "user", id: "wx-user-1", displayName: "微信用户" },
        channelId: "weixin",
        agentId: "agent-weixin-bot",
        conversationId: "conv-wx",
        profileId: "prof-1",
        createdAt: Date.now() - 3600_000,
      },
    ];

    const { container } = renderWithRuntime(livePaired, []);

    await waitFor(() => {
      const names = Array.from(container.querySelectorAll(".set2-row-name"))
        .map((el) => el.textContent ?? "");
      expect(names.some((n) => n.includes("微信用户"))).toBe(true);
    }, { timeout: 3000 });

    // The weixin row must have a glyph (pair-row-ch) with an SVG inside
    const grantedRows = container.querySelectorAll(
      ".pair-section:last-child .set2-row.pair-row",
    );
    expect(grantedRows.length).toBeGreaterThan(0);
    const weixinRow = grantedRows[0];
    const glyph = weixinRow.querySelector(".pair-row-ch");
    expect(glyph).not.toBeNull();
    expect(glyph!.querySelector("svg")).not.toBeNull();
  });

  test("telegram pairing matches telegram tab scope filter", async () => {
    const livePaired = [
      {
        id: "tg-live",
        peer: { kind: "user", id: "tg-user-1", displayName: "Telegram用户" },
        channelId: "telegram",
        agentId: "agent-telegram-bot",
        conversationId: "conv-tg",
        profileId: "prof-1",
        createdAt: Date.now() - 7200_000,
      },
      {
        id: "fs-live",
        peer: { kind: "user", id: "fs-user-1", displayName: "飞书用户" },
        channelId: "feishu",
        agentId: "agent-telegram-bot",
        conversationId: "conv-fs",
        profileId: "prof-1",
        createdAt: Date.now() - 7200_000,
      },
    ];

    const { container } = renderWithRuntime(livePaired, []);

    await waitFor(() => {
      const names = Array.from(container.querySelectorAll(".set2-row-name"))
        .map((el) => el.textContent ?? "");
      expect(names.some((n) => n.includes("Telegram用户"))).toBe(true);
    }, { timeout: 3000 });

    // Find and click Telegram tab (use fireEvent for React state update)
    const tabs = Array.from(container.querySelectorAll(".conn-tab"));
    const telegramTab = tabs.find((t) => t.textContent?.includes("Telegram"));
    expect(telegramTab).toBeTruthy();

    fireEvent.click(telegramTab!);

    // After clicking Telegram tab, only the telegram row should show
    const grantedRows = container.querySelectorAll(
      ".pair-section:last-child .set2-row.pair-row",
    );
    expect(grantedRows.length).toBe(1);
    expect(grantedRows[0].querySelector(".set2-row-name")?.textContent).toContain("Telegram用户");
  });
});

// ─── (iii) agent mapped to display name via useBootstrap().agents ─────────────

describe("agent chip shows display name from useBootstrap().agents, not raw agentId", () => {
  test("granted row chip shows display name, not raw agentId", async () => {
    const livePaired = [
      {
        id: "name-live",
        peer: { kind: "user", id: "u1", displayName: "测试用户" },
        channelId: "feishu",
        agentId: "agent-telegram-bot",  // raw id — should NOT appear in chip
        conversationId: "conv-1",
        profileId: "prof-1",
        createdAt: Date.now() - 86400_000,
      },
    ];

    const { container } = renderWithRuntime(livePaired, []);

    await waitFor(() => {
      const names = Array.from(container.querySelectorAll(".set2-row-name"))
        .map((el) => el.textContent ?? "");
      expect(names.some((n) => n.includes("测试用户"))).toBe(true);
    }, { timeout: 3000 });

    // chip must show the mapped name "Telegram 助手" not the raw id "agent-telegram-bot"
    const chip = container.querySelector(".pair-section:last-child .chip");
    expect(chip).not.toBeNull();
    expect(chip!.textContent).toContain("Telegram 助手");
    expect(chip!.textContent).not.toContain("agent-telegram-bot");
  });

  test("pending row chip shows display name from agents when committed", async () => {
    // Pending rows in pendingToEntry get agent:"" (no agentId yet) — chip won't render.
    // But committed pending that becomes granted shows the name.
    // Test: pending row has NO agent chip (agentId is unknown for pending requests).
    const livePending = [
      {
        code: "111222",
        channelId: "feishu",
        peer: { kind: "user", id: "u2", displayName: "待审核用户" },
        createdAt: Date.now() - 600_000,
        expiresAt: Date.now() + 86400_000,
      },
    ];

    const { container } = renderWithRuntime([], livePending);

    await waitFor(() => {
      const names = Array.from(container.querySelectorAll(".set2-row-name"))
        .map((el) => el.textContent ?? "");
      expect(names.some((n) => n.includes("待审核用户"))).toBe(true);
    }, { timeout: 3000 });

    // pending rows: agent is unknown, chip should NOT show a raw empty string or id
    const pendingSection = container.querySelectorAll(".pair-section")[0];
    const chip = pendingSection.querySelector(".chip");
    // chip is absent for pending rows with no agentId (empty string → no PAIR_AGENTS match, no chip)
    // After B-4: agent-name map has no match for "" → chip absent
    if (chip) {
      expect(chip.textContent?.trim()).toBe("");
    }
  });

  test("agent name fallback to agentId when not found in agents list", async () => {
    const livePaired = [
      {
        id: "unknown-agent",
        peer: { kind: "user", id: "u3", displayName: "未知智能体用户" },
        channelId: "feishu",
        agentId: "unknown-agent-id",  // not in MOCK_AGENTS
        conversationId: "conv-3",
        profileId: "prof-1",
        createdAt: Date.now() - 86400_000 * 7,
      },
    ];

    const { container } = renderWithRuntime(livePaired, []);

    await waitFor(() => {
      const names = Array.from(container.querySelectorAll(".set2-row-name"))
        .map((el) => el.textContent ?? "");
      expect(names.some((n) => n.includes("未知智能体用户"))).toBe(true);
    }, { timeout: 3000 });

    // Chip should show raw agentId as fallback when name not found
    const chip = container.querySelector(".pair-section:last-child .chip");
    expect(chip).not.toBeNull();
    expect(chip!.textContent).toContain("unknown-agent-id");
  });
});
