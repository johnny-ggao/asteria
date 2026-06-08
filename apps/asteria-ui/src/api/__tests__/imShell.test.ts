import { afterEach, beforeAll, beforeEach, expect, mock, test } from "bun:test";

/**
 * imShell wraps the IM Tauri shell commands. These tests mock
 * "@tauri-apps/api/core" `invoke` and assert each wrapper calls the EXACT
 * command id with the EXACT arg keys the Rust command expects (Tauri converts
 * snake_case Rust params to camelCase on the JS boundary).
 *
 * Security: the suite also asserts the module never calls console.* — the
 * credential payload must never reach a log line (threat T-24.1-04).
 */

const invokeMock = mock(async (_cmd: string, _args?: unknown) => undefined as unknown);

let imShell: typeof import("../imShell").imShell;

beforeAll(async () => {
  mock.restore();
  Object.defineProperty(globalThis, "__TAURI__", { value: {}, configurable: true });
  mock.module("@tauri-apps/api/core", () => ({
    invoke: invokeMock,
  }));
  const mod = await import("../imShell");
  imShell = mod.imShell;
});

beforeEach(() => {
  invokeMock.mockReset();
  invokeMock.mockImplementation(async () => undefined as unknown);
});

afterEach(() => {
  invokeMock.mockReset();
});

function lastCall(): [string, unknown] {
  const call = invokeMock.mock.calls.at(-1);
  if (!call) {throw new Error("invoke was not called");}
  return [call[0] as string, call[1]];
}

test("feishu.set invokes im_feishu_set_credentials with request.credentials", async () => {
  await imShell.feishu.set({ appId: "cli_a", appSecret: "sec" });
  const [cmd, args] = lastCall();
  expect(cmd).toBe("im_feishu_set_credentials");
  expect(args).toEqual({ request: { credentials: { appId: "cli_a", appSecret: "sec" } } });
});

test("feishu.clear invokes im_feishu_clear_credentials with no args", async () => {
  await imShell.feishu.clear();
  const [cmd] = lastCall();
  expect(cmd).toBe("im_feishu_clear_credentials");
});

test("feishu.hasCredentials invokes im_feishu_has_credentials", async () => {
  invokeMock.mockImplementation(async () => true);
  const has = await imShell.feishu.hasCredentials();
  const [cmd] = lastCall();
  expect(cmd).toBe("im_feishu_has_credentials");
  expect(has).toBe(true);
});

test("dingtalk.set invokes im_dingtalk_set_credentials with request.credentials", async () => {
  await imShell.dingtalk.set({ clientId: "id", clientSecret: "sec" });
  const [cmd, args] = lastCall();
  expect(cmd).toBe("im_dingtalk_set_credentials");
  expect(args).toEqual({ request: { credentials: { clientId: "id", clientSecret: "sec" } } });
});

test("dingtalk.clear invokes im_dingtalk_clear_credentials", async () => {
  await imShell.dingtalk.clear();
  expect(lastCall()[0]).toBe("im_dingtalk_clear_credentials");
});

test("dingtalk.hasCredentials invokes im_dingtalk_has_credentials", async () => {
  invokeMock.mockImplementation(async () => false);
  const has = await imShell.dingtalk.hasCredentials();
  expect(lastCall()[0]).toBe("im_dingtalk_has_credentials");
  expect(has).toBe(false);
});

test("setChannelConfig invokes im_set_channel_config with request.channel + request.config", async () => {
  await imShell.setChannelConfig("feishu", { enabled: true });
  const [cmd, args] = lastCall();
  expect(cmd).toBe("im_set_channel_config");
  expect(args).toEqual({ request: { channel: "feishu", config: { enabled: true } } });
});

test("getConfig invokes im_get_config with no args", async () => {
  invokeMock.mockImplementation(async () => ({}));
  await imShell.getConfig();
  expect(lastCall()[0]).toBe("im_get_config");
});

test("pairing.commit invokes im_pairing_commit with request payload", async () => {
  const request = { code: "482917", agentId: "a1", conversationId: "c1" };
  await imShell.pairing.commit(request);
  const [cmd, args] = lastCall();
  expect(cmd).toBe("im_pairing_commit");
  expect(args).toEqual({ request });
});

test("pairing.pendingDelete invokes im_pending_delete with code", async () => {
  await imShell.pairing.pendingDelete("482917");
  const [cmd, args] = lastCall();
  expect(cmd).toBe("im_pending_delete");
  expect(args).toEqual({ code: "482917" });
});

test("pairing.delete invokes im_pairing_delete with pairingId", async () => {
  await imShell.pairing.delete("p1");
  const [cmd, args] = lastCall();
  expect(cmd).toBe("im_pairing_delete");
  expect(args).toEqual({ pairingId: "p1" });
});

test("weixin.loginStart invokes im_weixin_login_start with no args", async () => {
  invokeMock.mockImplementation(async () => ({ qrData: "x", sessionId: "s1" }));
  const start = await imShell.weixin.loginStart();
  expect(lastCall()[0]).toBe("im_weixin_login_start");
  expect(start.sessionId).toBe("s1");
});

test("weixin.loginPoll invokes im_weixin_login_poll with sessionId", async () => {
  invokeMock.mockImplementation(async () => ({ status: "pending" }));
  await imShell.weixin.loginPoll("s1");
  const [cmd, args] = lastCall();
  expect(cmd).toBe("im_weixin_login_poll");
  expect(args).toEqual({ sessionId: "s1" });
});

test("imShell module source never calls console.* (credential payloads must not be logged)", async () => {
  const file = Bun.file(new URL("../imShell.ts", import.meta.url));
  const src = await file.text();
  // Match an actual console call (`console.<method>(`), not the bare substring,
  // so an explanatory comment mentioning console does not trip the assertion.
  expect(/console\.\w+\s*\(/.test(src)).toBe(false);
  expect(/from\s+["']react["']/.test(src)).toBe(false);
});
