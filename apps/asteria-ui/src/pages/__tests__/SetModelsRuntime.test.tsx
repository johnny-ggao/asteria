/**
 * SetModels runtime wiring tests.
 * Asserts: loading state, successful loaded state, and error handling states.
 */
import { render, waitFor, act, fireEvent } from "@testing-library/react";
import { SetModels } from "../settings/SetModels";
import { RuntimeContext } from "../../runtime/runtimeContext";
import { test, expect, mock, beforeEach, afterEach } from "bun:test";

// Phase 6 D-02 / D-03: ProviderModal now portals through the Phase 5 Modal
// host into `.content`. Ensure that target exists for every test in this file.
// Track the node we own so we can remove it after each test — leaving a
// document-level `.content` around poisons later test files whose Modal
// consumers expect to portal into their own per-test container.
let injectedContentRoot: HTMLElement | null = null;
beforeEach(() => {
  if (!document.querySelector(".content")) {
    const root = document.createElement("div");
    root.className = "content";
    document.body.appendChild(root);
    injectedContentRoot = root;
  }
});
afterEach(() => {
  if (injectedContentRoot && injectedContentRoot.isConnected) {
    injectedContentRoot.remove();
  }
  injectedContentRoot = null;
});

const invokeCalls: string[] = [];

mock.module("@tauri-apps/api/core", () => ({
  invoke: async (command: string, _args?: any) => {
    invokeCalls.push(command);
    return null;
  },
}));

function makeApiClient(providers: { id: string; name: string; models: unknown[]; authProfiles: unknown[]; authOrder: string[] }[]) {
  return {
    get: async (p: string) => {
      if (p === "/v1/model-settings") {
        return {
          connections: providers,
        };
      }
      return {};
    },
    post: async (p: string, body: unknown) => {
      if (p === "/v1/model-settings/test") {
        return { ok: true, provider: "anthropic", model: "claude", message: "connected" };
      }
      return {};
    },
    postForm: async () => ({}),
    put: async () => ({}),
    patch: async () => ({}),
    delete: async () => {},
    base: "http://127.0.0.1:9000",
    token: "test-token",
  } as any;
}

const runtimeValue = (apiClient: any) => ({
  apiClient,
  profile: null,
  agents: [],
  bootstrapped: true,
  error: null,
});

test("SetModels shows loading skeleton state when no apiClient", () => {
  const { container } = render(<SetModels />);
  expect(container.querySelector(".ed2-pane")).toBeTruthy();
  // list with aria-busy="true"
  const list = container.querySelector(".set2-list");
  expect(list).toBeTruthy();
  expect(list?.getAttribute("aria-busy")).toBe("true");
});

test("SetModels fetches model settings and renders real providers", async () => {
  const liveProviders = [
    {
      id: "live-provider-1",
      name: "运行时真实提供商",
      models: [{ id: "m1", modelRef: "live-provider-1/gpt-4o", name: "gpt-4o", reasoning: false, input: [] }],
      authProfiles: [{ id: "ap1", connectionId: "live-provider-1", mode: "api-key", label: "profile1", status: "configured" }],
      authOrder: [],
      auth: "api-key",
      enabled: true,
    },
  ];

  const mockApiClient = makeApiClient(liveProviders);

  const { container } = render(
    <RuntimeContext.Provider value={runtimeValue(mockApiClient)}>
      <SetModels />
    </RuntimeContext.Provider>
  );

  await waitFor(() => {
    const text = container.textContent ?? "";
    expect(text).toContain("运行时真实提供商");
    expect(text).toContain("已连接");
  }, { timeout: 3000 });
});

test("SetModels shows honest error block when apiClient fetch fails", async () => {
  const failingClient = {
    get: async () => { throw new Error("network error"); },
    post: async () => ({}),
    postForm: async () => ({}),
    put: async () => ({}),
    patch: async () => ({}),
    delete: async () => {},
    base: "http://127.0.0.1:9000",
    token: "test-token",
  } as any;

  const { container } = render(
    <RuntimeContext.Provider value={runtimeValue(failingClient)}>
      <SetModels />
    </RuntimeContext.Provider>
  );

  await waitFor(() => {
    const text = container.textContent ?? "";
    expect(text).toContain("加载提供商失败");
    expect(text).toContain("重试");
  }, { timeout: 3000 });
});

test("SetModels supports provider with dual auth profiles and Tab switching", async () => {
  const providers = [
    {
      id: "openai",
      name: "OpenAI",
      models: [
        { id: "gpt-4o", modelRef: "openai/gpt-4o", name: "gpt-4o", reasoning: false, input: [] }
      ],
      authProfiles: [
        { id: "ap-key", connectionId: "openai", mode: "api-key", label: "OpenAI API Key", status: "off" },
        { id: "ap-oauth", connectionId: "openai", mode: "chatgpt-oauth", label: "ChatGPT OAuth", status: "missing" }
      ],
      authOrder: [],
      auth: "apiKey",
      enabled: true,
    },
  ];

  const mockApiClient = makeApiClient(providers);

  const { container, getByText, getByPlaceholderText, queryByPlaceholderText } = render(
    <RuntimeContext.Provider value={runtimeValue(mockApiClient)}>
      <SetModels />
    </RuntimeContext.Provider>
  );

  // 1. Wait for provider to load
  await waitFor(() => {
    expect(container.textContent).toContain("OpenAI");
  });

  // 2. Click on the provider row to open the modal
  const providerBtn = container.querySelector(".set2-row-btn");
  expect(providerBtn).toBeTruthy();
  await act(async () => {
    fireEvent.click(providerBtn!);
  });

  // 3. Verify modal header and tabs are shown.
  // Phase 6 D-03: Modal host (size="large") renders the dialog as `.ed2-modal`;
  // query the document because Modal may portal outside the test container.
  await waitFor(() => {
    expect(document.querySelector(".ed2-modal")).toBeTruthy();
    expect(getByText("API Key 接入")).toBeTruthy();
    expect(getByText("网页账户登录(OAuth)")).toBeTruthy();
  });

  // 4. API Key tab should be active by default
  expect(getByPlaceholderText("sk-ant-...")).toBeTruthy();

  // 5. Click on the OAuth tab
  await act(async () => {
    fireEvent.click(getByText("网页账户登录(OAuth)"));
  });

  // 6. Verify OAuth tab is shown and API Key input is hidden
  await waitFor(() => {
    expect(queryByPlaceholderText("sk-ant-...")).toBeNull();
    expect(getByText("登录 ChatGPT 网页账号")).toBeTruthy();
  });

  // 7. Click on the ChatGPT OAuth Login button
  const loginBtn = getByText("登录 ChatGPT 网页账号");
  await act(async () => {
    fireEvent.click(loginBtn);
  });

  // 8. Verify the Tauri command "start_chatgpt_login" was invoked
  expect(invokeCalls).toContain("start_chatgpt_login");
});
