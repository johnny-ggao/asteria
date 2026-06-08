/**
 * PageChannels tests (Plan 24.1-03) — live IM-plane wiring.
 *
 * The page is wired to the unified `../api/im` surface (imApi over HTTP +
 * imShell over Tauri). These tests mock that module plus the runtime context,
 * and assert:
 *   - mount loads status/pairings/config and renders LIVE counts (not the old
 *     hardcoded 12/4 demo data; CHAN_INITIAL is gone);
 *   - the credential forms call imShell.feishu.set / imShell.dingtalk.set with
 *     the camelCase field args, and never pre-fill a stored secret (T-24.1-07);
 *   - the agent picker + enable toggle call imShell.setChannelConfig with the
 *     bound agentId in options (D-05);
 *   - a rejected imApi.getStatus renders the inline error state, not a crash.
 *
 * Visual contracts (conn-, chan-, pdraw- class names) are still asserted so the
 * design is not regressed.
 */

import { render, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, mock, test } from "bun:test";
import type { ChannelStatus } from "@vulture/protocol/src/v1/im";
import type {
  ImConfig,
  ImShellPairingsView,
} from "../../api/imShell";
import { RuntimeContext, type RuntimeContextValue } from "../../runtime/runtimeContext";
import type { Agent } from "../../runtime/useGatewayBootstrap";

// ─── Mock fixtures (mutable so tests can tweak per-case) ───────────────────────

let statusChannels: Partial<Record<string, ChannelStatus>> = {};
let pairingsHttp = { paired: [] as unknown[], pending: [] as unknown[] };
let shellConfig: ImConfig = {};
let feishuHas = false;
let dingtalkHas = false;
let shellPairings: ImShellPairingsView = { pending: [], paired: [] };

let getStatusImpl: () => Promise<{ channels: Partial<Record<string, ChannelStatus>> }> = async () => ({
  channels: statusChannels,
});

const feishuSet = mock(async (_creds: Record<string, unknown>) => undefined);
const dingtalkSet = mock(async (_creds: Record<string, unknown>) => undefined);
const setChannelConfig = mock(async (_channel: string, _config: unknown) => shellConfig);
const pairingCommit = mock(async (_req: unknown) => undefined);
const pairingPendingDelete = mock(async (_code: string) => undefined);
const pairingDelete = mock(async (_id: string) => undefined);
const weixinLoginStart = mock(async () => ({ qrData: "data:image/png;base64,QR", sessionId: "sess-1" }));
const weixinLoginPoll = mock(async (_sessionId: string) => ({ status: "pending" as const }));

function resetMocks(): void {
  statusChannels = {};
  pairingsHttp = { paired: [], pending: [] };
  shellConfig = {};
  feishuHas = false;
  dingtalkHas = false;
  shellPairings = { pending: [], paired: [] };
  getStatusImpl = async () => ({ channels: statusChannels });
  feishuSet.mockReset();
  feishuSet.mockImplementation(async () => undefined);
  dingtalkSet.mockReset();
  dingtalkSet.mockImplementation(async () => undefined);
  setChannelConfig.mockReset();
  setChannelConfig.mockImplementation(async () => shellConfig);
  pairingCommit.mockReset();
  pairingCommit.mockImplementation(async () => undefined);
  pairingPendingDelete.mockReset();
  pairingPendingDelete.mockImplementation(async () => undefined);
  pairingDelete.mockReset();
  pairingDelete.mockImplementation(async () => undefined);
  weixinLoginStart.mockReset();
  weixinLoginStart.mockImplementation(async () => ({ qrData: "data:image/png;base64,QR", sessionId: "sess-1" }));
  weixinLoginPoll.mockReset();
  weixinLoginPoll.mockImplementation(async () => ({ status: "pending" as const }));
}

mock.module("../../api/im", () => ({
  imApi: {
    getStatus: () => getStatusImpl(),
    listPairings: async () => pairingsHttp,
  },
  imShell: {
    feishu: {
      set: feishuSet,
      clear: async () => undefined,
      hasCredentials: async () => feishuHas,
    },
    dingtalk: {
      set: dingtalkSet,
      clear: async () => undefined,
      hasCredentials: async () => dingtalkHas,
    },
    weixin: {
      loginStart: weixinLoginStart,
      loginPoll: weixinLoginPoll,
    },
    pairing: {
      list: async () => shellPairings,
      commit: pairingCommit,
      pendingDelete: pairingPendingDelete,
      delete: pairingDelete,
    },
    setChannelConfig,
    getConfig: async () => shellConfig,
  },
}));

const { PageChannels } = await import("../PageChannels");

// ─── Runtime context ───────────────────────────────────────────────────────────

const bootstrapAgents: Agent[] = [
  { id: "rc", name: "研发协作员", description: "帮你阅读代码库、写补丁、跑回归测试。", avatar: "glasses", model: "sonnet-4.5" },
  { id: "rs", name: "研究员", description: "联网搜索 + 文献查找，会标注信息来源。", avatar: "teal", model: "sonnet-4.5" },
  { id: "ds", name: "设计批评家", description: "看截图给 UI 反馈，口气直接。", avatar: "purple", model: "opus-4" },
];

const stubClient = {} as RuntimeContextValue["apiClient"];

function makeRuntime(overrides: Partial<RuntimeContextValue> = {}): RuntimeContextValue {
  return {
    apiClient: stubClient,
    profile: { id: "test-profile", name: "Test Profile", activeAgentId: "rc" },
    agents: bootstrapAgents,
    bootstrapped: true,
    bootstrapLoading: false,
    error: null,
    refreshBootstrap: async () => true,
    ...overrides,
  };
}

function renderPage(overrides: Partial<RuntimeContextValue> = {}) {
  const contentRoot = document.createElement("main");
  contentRoot.className = "content";
  document.body.appendChild(contentRoot);

  const result = render(
    <RuntimeContext.Provider value={makeRuntime(overrides)}>
      <PageChannels onNav={() => {}} />
    </RuntimeContext.Provider>,
  );
  return { ...result, contentRoot };
}

beforeEach(() => {
  resetMocks();
});

afterEach(() => {
  document.querySelectorAll(".content").forEach((node) => node.remove());
});

// ─── Structure (visual contracts preserved) ────────────────────────────────────

test("channels renders header and 3 cards", async () => {
  const { container } = renderPage();
  await waitFor(() => {
    expect(container.querySelector(".page-title")!.textContent).toContain("消息渠道");
  });
  expect(container.querySelectorAll(".conn-card:not(.conn-card-add)").length).toBe(3);
});

// ─── (1) mount loads live data, not static 12/4 demo ───────────────────────────

test("mount loads live status/pairings/config and renders live counts (no 12/4 demo)", async () => {
  statusChannels = { dingtalk: { phase: "active", connectedAt: 1 } };
  shellConfig = { dingtalk: { enabled: true, options: { agentId: "rc" } } };
  dingtalkHas = true;
  shellPairings = {
    pending: [],
    paired: [
      { id: "p1", channel_id: "dingtalk", peer: { kind: "user", id: "u1" }, agent_id: "rc", conversation_id: "im:dingtalk:u1", profile_id: "pf", created_at: 1 },
      { id: "p2", channel_id: "dingtalk", peer: { kind: "group", id: "g1" }, agent_id: "rc", conversation_id: "im:dingtalk:g1", profile_id: "pf", created_at: 1 },
    ],
  };

  const { container } = renderPage();

  await waitFor(() => {
    const ok = container.querySelector(".conn-card.status-ok");
    expect(ok).toBeTruthy();
  });
  // Dingtalk card shows the live paired counts (1 user, 1 group), never 12/4.
  const okCard = container.querySelector(".conn-card.status-ok")!;
  expect(okCard.querySelector(".chip-success")!.textContent).toContain("已关联");
  expect(okCard.textContent).toContain("1 个用户");
  expect(okCard.textContent).not.toContain("12 个用户");
});

test("with no live data all cards are off (CHAN_INITIAL removed)", async () => {
  const { container } = renderPage();
  await waitFor(() => {
    expect(container.querySelectorAll(".conn-card:not(.conn-card-add)").length).toBe(3);
  });
  // No demo 'ok'/'pending' cards survive — every card is off until live data arrives.
  expect(container.querySelectorAll(".conn-card.status-off").length).toBe(3);
  expect(container.querySelector(".conn-card.status-ok")).toBeNull();
});

// ─── (2) Feishu credential save ────────────────────────────────────────────────

function findCard(container: HTMLElement, name: string): HTMLElement {
  const cards = container.querySelectorAll<HTMLElement>(".conn-card:not(.conn-card-add)");
  const card = Array.from(cards).find(
    (c) => c.querySelector(".conn-card-name")?.textContent?.includes(name),
  );
  if (!card) {throw new Error(`card not found: ${name}`);}
  return card;
}

/** Opens the agent-picker modal (agent row on card). */
function openCard(container: HTMLElement, name: string): void {
  const card = findCard(container, name);
  fireEvent.click(card.querySelector(".chan-card-agent")!);
}

/** Opens the channel settings modal (card footer CTA). */
function openCardSettings(container: HTMLElement, name: string): void {
  openCardSetupCta(container, name);
}

/** Opens settings via the card footer CTA (钉钉/飞书「设置机器人」). */
function openCardSetupCta(container: HTMLElement, name: string): void {
  const card = findCard(container, name);
  const btn = card.querySelector(".chan-card-cta");
  if (!btn) {throw new Error(`setup CTA not found on: ${name}`);}
  fireEvent.click(btn);
}

/** Opens the WeChat bind QR modal (card footer button). */
function openWeixinBind(container: HTMLElement): void {
  const card = findCard(container, "微信");
  fireEvent.click(card.querySelector(".chan-card-cta")!);
}

test("submitting the Feishu form calls feishu.set with camelCase args", async () => {
  const { container } = renderPage();
  await waitFor(() => expect(container.querySelectorAll(".conn-card:not(.conn-card-add)").length).toBe(3));
  openCardSetupCta(container, "飞书");
  const modal = document.querySelector(".ed2.ed2-modal")!;
  const idInput = modal.querySelector<HTMLInputElement>(".chan-cred-id")!;
  const secretInput = modal.querySelector<HTMLInputElement>(".chan-cred-secret")!;
  // No read-back: inputs start empty (T-24.1-07).
  expect(idInput.value).toBe("");
  expect(secretInput.value).toBe("");

  fireEvent.change(idInput, { target: { value: "cli_abc" } });
  fireEvent.change(secretInput, { target: { value: "shh" } });
  fireEvent.click(modal.querySelector(".chan-cred-save")!);

  await waitFor(() => expect(feishuSet).toHaveBeenCalledTimes(1));
  expect(feishuSet.mock.calls[0]![0]).toMatchObject({ appId: "cli_abc", appSecret: "shh" });
});

test("Feishu card shows 已配置 once credentials are present", async () => {
  feishuHas = true;
  const { container } = renderPage();
  await waitFor(() => expect(container.querySelectorAll(".conn-card:not(.conn-card-add)").length).toBe(3));
  openCardSettings(container, "飞书");
  const modal = document.querySelector(".ed2.ed2-modal")!;
  await waitFor(() => expect(modal.textContent).toContain("已配置"));
});

// Regression: credential management is a SHELL concern and must not depend on
// the HTTP apiClient. With apiClient = null (Python backend HTTP not ready), the
// shell hasCredentials probe must still run so 已配置 reflects the saved keychain
// state. Previously reload() bailed at `if (!apiClient) return null`, so saving a
// credential produced no follow-up IPC and no UI reaction (live-UAT G-2).
test("Feishu 已配置 reflects without apiClient (shell probes ungated)", async () => {
  feishuHas = true;
  const { container } = renderPage({ apiClient: null });
  await waitFor(() => expect(container.querySelectorAll(".conn-card:not(.conn-card-add)").length).toBe(3));
  openCardSettings(container, "飞书");
  const modal = document.querySelector(".ed2.ed2-modal")!;
  await waitFor(() => expect(modal.textContent).toContain("已配置"));
});

// ─── (3) DingTalk credential save ──────────────────────────────────────────────

test("submitting the DingTalk form calls dingtalk.set with clientId/clientSecret", async () => {
  const { container } = renderPage();
  await waitFor(() => expect(container.querySelectorAll(".conn-card:not(.conn-card-add)").length).toBe(3));
  openCardSettings(container, "钉钉");

  const modal = document.querySelector(".ed2.ed2-modal")!;
  fireEvent.change(modal.querySelector(".chan-cred-id")!, { target: { value: "ck" } });
  fireEvent.change(modal.querySelector(".chan-cred-secret")!, { target: { value: "cs" } });
  fireEvent.click(modal.querySelector(".chan-cred-save")!);

  await waitFor(() => expect(dingtalkSet).toHaveBeenCalledTimes(1));
  expect(dingtalkSet.mock.calls[0]![0]).toEqual({ clientId: "ck", clientSecret: "cs" });
});

// ─── (4) enable toggle binds agent in options ──────────────────────────────────

test("toggling enable calls setChannelConfig with enabled + bound agentId in options", async () => {
  shellConfig = { feishu: { enabled: false, options: { agentId: "rc" } } };
  feishuHas = true;
  const { container } = renderPage();
  await waitFor(() => expect(container.querySelectorAll(".conn-card:not(.conn-card-add)").length).toBe(3));
  openCardSettings(container, "飞书");

  const modal = document.querySelector(".ed2.ed2-modal")!;
  const toggle = modal.querySelector<HTMLInputElement>(".chan-enable-checkbox")!;
  fireEvent.click(toggle);

  await waitFor(() => expect(setChannelConfig).toHaveBeenCalled());
  const [channel, config] = setChannelConfig.mock.calls[0]!;
  expect(channel).toBe("feishu");
  expect(config).toMatchObject({ enabled: true, options: { agentId: "rc" } });
});

test("picking an agent calls setChannelConfig with that agentId", async () => {
  const { container } = renderPage();
  await waitFor(() => expect(container.querySelectorAll(".conn-card:not(.conn-card-add)").length).toBe(3));
  openCard(container, "飞书");

  const modal = document.querySelector(".chan-agent-picker")!;
  const pick = modal.querySelectorAll<HTMLInputElement>(".chan-agent-pick input")[0];
  fireEvent.click(pick);

  await waitFor(() => expect(setChannelConfig).toHaveBeenCalled());
  const [, config] = setChannelConfig.mock.calls[0]!;
  expect((config as { options: { agentId: string } }).options.agentId).toBe("rc");
});

// ─── (5) rejected getStatus → inline error, no crash ───────────────────────────

test("rejected imApi.getStatus renders inline error state, no crash", async () => {
  getStatusImpl = async () => {
    throw new Error("backend down");
  };
  const { container } = renderPage();
  await waitFor(() => {
    expect(container.querySelector(".chan-error")).toBeTruthy();
  });
  expect(container.querySelector(".chan-error")!.textContent).toContain("backend down");
  // Page still rendered its shell — no crash.
  expect(container.querySelector(".page-title")).toBeTruthy();
});

// Regression (live-UAT G-4): with the backend unreachable (bootstrapped=false AND
// apiClient=null), the page must STILL load shell credential state on mount, so a
// saved credential shows 已配置. Previously the mount effect gated on bootstrapped,
// so with the backend down the page never probed has-credentials and the chip
// never appeared despite im_feishu_has_credentials returning true.
test("loads 已配置 on mount even when bootstrapped=false and apiClient=null", async () => {
  feishuHas = true;
  const { container } = renderPage({ bootstrapped: false, apiClient: null });
  await waitFor(() => expect(container.querySelectorAll(".conn-card:not(.conn-card-add)").length).toBe(3));
  openCardSettings(container, "飞书");
  const modal = document.querySelector(".ed2.ed2-modal")!;
  await waitFor(() => expect(modal.textContent).toContain("已配置"));
});

// Regression (live-UAT G-3): a failed HTTP getStatus must surface the error banner
// but must NOT discard the shell-derived state — the 已配置 chip still reflects the
// saved credential. Previously reload() threw on a getStatus rejection (apiClient
// present), discarding the assembled shell state so the chip never appeared even
// though im_feishu_has_credentials was true.
test("HTTP getStatus failure still shows 已配置 from shell credentials", async () => {
  feishuHas = true;
  getStatusImpl = async () => {
    throw new Error("backend down");
  };
  const { container } = renderPage();
  await waitFor(() => expect(container.querySelector(".chan-error")).toBeTruthy());
  openCardSettings(container, "飞书");
  const modal = document.querySelector(".ed2.ed2-modal")!;
  // Shell-derived credential presence survives the HTTP failure.
  await waitFor(() => expect(modal.textContent).toContain("已配置"));
});

// ─── Security: no stored-secret read-back ──────────────────────────────────────

test("credential inputs are never pre-filled even when has-credentials is true", async () => {
  feishuHas = true;
  const { container } = renderPage();
  await waitFor(() => expect(container.querySelectorAll(".conn-card:not(.conn-card-add)").length).toBe(3));
  openCardSettings(container, "飞书");
  const modal = document.querySelector(".ed2.ed2-modal")!;
  expect(modal.querySelector<HTMLInputElement>(".chan-cred-id")!.value).toBe("");
  expect(modal.querySelector<HTMLInputElement>(".chan-cred-secret")!.value).toBe("");
});

// ─── Task 2: pairing approve / reject / revoke ─────────────────────────────────

function feishuWithPending() {
  shellConfig = { feishu: { enabled: true, options: { agentId: "rc" } } };
  feishuHas = true;
  shellPairings = {
    pending: [
      { code: "123456", channel_id: "feishu", peer: { kind: "user", id: "u9", display_name: "小明" }, created_at: 1, expires_at: 9_999_999_999_999 },
    ],
    paired: [
      { id: "pair-1", channel_id: "feishu", peer: { kind: "user", id: "u1" }, agent_id: "rc", conversation_id: "im:feishu:u1", profile_id: "pf", created_at: 1 },
    ],
  };
}

test("(6) Approve calls commit once with { code, agentId, conversationId }", async () => {
  feishuWithPending();
  const { container } = renderPage();
  await waitFor(() => expect(container.querySelectorAll(".conn-card:not(.conn-card-add)").length).toBe(3));
  openCardSettings(container, "飞书");

  const modal = document.querySelector(".ed2.ed2-modal")!;
  await waitFor(() => expect(modal.querySelector(".chan-pairing-approve")).toBeTruthy());
  fireEvent.click(modal.querySelector(".chan-pairing-approve")!);

  await waitFor(() => expect(pairingCommit).toHaveBeenCalledTimes(1));
  expect(pairingCommit.mock.calls[0]![0]).toEqual({
    code: "123456",
    agentId: "rc",
    conversationId: "im:feishu:u9",
  });
});

test("(7) Approve with no bound agent shows block message and does NOT call commit", async () => {
  // Config present but NO agentId bound.
  shellConfig = { feishu: { enabled: false, options: {} } };
  feishuHas = true;
  shellPairings = {
    pending: [
      { code: "654321", channel_id: "feishu", peer: { kind: "user", id: "u9" }, created_at: 1, expires_at: 9_999_999_999_999 },
    ],
    paired: [],
  };
  const { container } = renderPage();
  await waitFor(() => expect(container.querySelectorAll(".conn-card:not(.conn-card-add)").length).toBe(3));
  openCardSettings(container, "飞书");

  const modal = document.querySelector(".ed2.ed2-modal")!;
  await waitFor(() => expect(modal.querySelector(".chan-pairing-block-msg")).toBeTruthy());
  // Approve button is disabled with no bound agent; force-clicking still must not commit.
  const approve = modal.querySelector<HTMLButtonElement>(".chan-pairing-approve")!;
  expect(approve.disabled).toBe(true);
  fireEvent.click(approve);
  await new Promise((r) => setTimeout(r, 20));
  expect(pairingCommit).not.toHaveBeenCalled();
});

test("(8) Reject calls pendingDelete(code)", async () => {
  feishuWithPending();
  const { container } = renderPage();
  await waitFor(() => expect(container.querySelectorAll(".conn-card:not(.conn-card-add)").length).toBe(3));
  openCardSettings(container, "飞书");

  const modal = document.querySelector(".ed2.ed2-modal")!;
  await waitFor(() => expect(modal.querySelector(".chan-pairing-reject")).toBeTruthy());
  fireEvent.click(modal.querySelector(".chan-pairing-reject")!);

  await waitFor(() => expect(pairingPendingDelete).toHaveBeenCalledTimes(1));
  expect(pairingPendingDelete.mock.calls[0]![0]).toBe("123456");
});

test("(9) Revoke calls delete(pairingId)", async () => {
  feishuWithPending();
  const { container } = renderPage();
  await waitFor(() => expect(container.querySelectorAll(".conn-card:not(.conn-card-add)").length).toBe(3));
  openCardSettings(container, "飞书");

  const modal = document.querySelector(".ed2.ed2-modal")!;
  await waitFor(() => expect(modal.querySelector(".chan-pairing-revoke")).toBeTruthy());
  fireEvent.click(modal.querySelector(".chan-pairing-revoke")!);

  await waitFor(() => expect(pairingDelete).toHaveBeenCalledTimes(1));
  expect(pairingDelete.mock.calls[0]![0]).toBe("pair-1");
});

test("no bulk-approve control exists (only per-row approve buttons)", async () => {
  feishuWithPending();
  const { container } = renderPage();
  await waitFor(() => expect(container.querySelectorAll(".conn-card:not(.conn-card-add)").length).toBe(3));
  openCardSettings(container, "飞书");
  const modal = document.querySelector(".ed2.ed2-modal")!;
  await waitFor(() => expect(modal.querySelector(".chan-pairing-approve")).toBeTruthy());
  // One pending row → exactly one approve button; no "approve all"/"批准全部".
  expect(modal.querySelectorAll(".chan-pairing-approve").length).toBe(1);
  expect(modal.textContent).not.toContain("批准全部");
  expect(modal.querySelector(".chan-pairing-approve-all")).toBeNull();
});

// ─── Task 2: WeChat QR login (honest failure) ──────────────────────────────────

test("(10) opening WeChat calls loginStart; on reject renders error, no fake success", async () => {
  weixinLoginStart.mockImplementation(async () => {
    throw new Error("微信服务不可用");
  });
  const { container } = renderPage();
  await waitFor(() => expect(container.querySelectorAll(".conn-card:not(.conn-card-add)").length).toBe(3));
  openWeixinBind(container);

  const modal = document.querySelector(".chan-weixin-bind-modal")!;
  await waitFor(() => expect(weixinLoginStart).toHaveBeenCalled());
  await waitFor(() => expect(modal.querySelector(".chan-qr-error")).toBeTruthy());
  expect(modal.querySelector(".chan-qr-error")!.textContent).toContain("微信服务不可用");
  // No fraudulent logged-in state.
  expect(modal.textContent).not.toContain("已登录");
  expect(modal.textContent).not.toContain("完成登录");
  expect(modal.querySelector(".chan-qr-confirmed")).toBeNull();
});

test("WeChat loginStart success renders the QR image (never the session token)", async () => {
  const { container } = renderPage();
  await waitFor(() => expect(container.querySelectorAll(".conn-card:not(.conn-card-add)").length).toBe(3));
  openWeixinBind(container);

  const modal = document.querySelector(".chan-weixin-bind-modal")!;
  await waitFor(() => expect(modal.querySelector(".chan-qr-img")).toBeTruthy());
  const img = modal.querySelector<HTMLImageElement>("img.chan-qr-img")!;
  expect(img.getAttribute("src")).toBe("data:image/png;base64,QR");
  // The session id must never be rendered as text.
  expect(modal.textContent).not.toContain("sess-1");
});

// ─── Page tabs (pairings migrated from sidebar) ────────────────────────────────

test("channels page has 渠道配置 and 配对授权 tabs", async () => {
  const { container } = renderPage();
  await waitFor(() => expect(container.querySelector(".chan-page-tabs")).toBeTruthy());
  const tabs = Array.from(container.querySelectorAll(".chan-page-tabs .conn-tab")).map(
    (el) => el.textContent?.trim(),
  );
  expect(tabs.some((t) => t?.includes("渠道配置"))).toBe(true);
  expect(tabs.some((t) => t?.includes("配对授权"))).toBe(true);
});

test("配对授权 tab shows pairings panel instead of channel cards", async () => {
  const contentRoot = document.createElement("main");
  contentRoot.className = "content";
  document.body.appendChild(contentRoot);

  const { container } = render(
    <RuntimeContext.Provider value={makeRuntime()}>
      <PageChannels onNav={() => {}} initialTab="pairings" />
    </RuntimeContext.Provider>,
  );

  await waitFor(() => expect(container.querySelector(".chan-pairings-panel")).toBeTruthy());
  expect(container.querySelector(".chan-grid")).toBeNull();
  expect(container.querySelector(".conn-summary")).toBeNull();
  contentRoot.remove();
});

test("clicking 配对授权 tab switches to pairings content", async () => {
  const { container } = renderPage();
  await waitFor(() => expect(container.querySelectorAll(".conn-card:not(.conn-card-add)").length).toBe(3));

  const pairingsTab = Array.from(container.querySelectorAll(".chan-page-tabs .conn-tab")).find(
    (el) => el.textContent?.includes("配对授权"),
  );
  expect(pairingsTab).toBeTruthy();
  fireEvent.click(pairingsTab!);

  await waitFor(() => expect(container.querySelector(".chan-pairings-panel")).toBeTruthy());
  expect(container.querySelector(".chan-grid")).toBeNull();
});
