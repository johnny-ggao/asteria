/**
 * ProviderModal.test.tsx — Phase 6 plan 06-04 Task 3.
 *
 * Coverage:
 *  - PROV-01 凭据 block (no section header; tabs or cred form).
 *  - PROV-02 cred-field + cred-input-wrap + eye-toggle.
 *  - PROV-03 测试连接 + status chip behavior.
 *  - PROV-04 可用模型 2-col (no 刷新 action — removed with live model fetch).
 *  - PROV-05 高级 prov-adv-grid 2-col.
 *  - PROV-06 footer: 保存右对齐，无全局「取消」.
 *  - behavior state paths: saveStatus / testResult / settingDefault / disconnect.
 *  - Modal-host integration: rendering through Phase 5 `<Modal size="large">`.
 *
 * Mock strategy (memory feedback_fixture_shape_masks_bug): the mocked
 * `modelSettingsApi` MUST mirror the real wrapper signatures from
 * `apps/frontend/src/api/modelSettings.ts` (saveCredential / deleteCredential /
 * updateConnection / deleteConnection / test). Do NOT invent fields.
 */

import { describe, it, expect, beforeEach, mock } from "bun:test";
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";
import { useRef } from "react";

const saveCredentialMock = mock(async (_client: any, _provider: string, _apiKey: string) => undefined);
const deleteCredentialMock = mock(async (_client: any, _provider: string) => undefined);
const updateConnectionMock = mock(async (_client: any, _id: string, _patch: any) => ({ id: _id }));
const deleteConnectionMock = mock(async (_client: any, _id: string) => undefined);
const testMock = mock(async (_client: any, _input: { modelRef: string }) => ({
  ok: true,
  provider: "anthropic",
  model: "claude-3-5-sonnet",
  message: "OK",
}));

mock.module("../../../api/modelSettings", () => ({
  modelSettingsApi: {
    get: mock(async () => ({ connections: [] })),
    test: testMock,
    saveCredential: saveCredentialMock,
    deleteCredential: deleteCredentialMock,
    updateConnection: updateConnectionMock,
    deleteConnection: deleteConnectionMock,
  },
}));

mock.module("@tauri-apps/api/core", () => ({
  invoke: mock(async () => null),
}));

// Stub RuntimeProvider so useApiClient returns a non-null fake client.
const FAKE_CLIENT = { base: "http://127.0.0.1:9999", token: "test" };
mock.module("../../../runtime/RuntimeProvider", () => ({
  useApiClient: () => FAKE_CLIENT,
}));

import { ProviderModal, type Provider } from "../ProviderModal";
import { Modal } from "../../../components/modal/Modal";

const FIXTURE_OK: Provider = {
  id: "anthropic",
  name: "Anthropic",
  mark: "A",
  tint: "oklch(0.82 0.08 268 / 0.18)",
  detail: "1 个模型",
  status: "ok",
  auth: "apiKey",
  endpoint: "https://api.anthropic.com",
  models: ["claude-3-5-sonnet", "claude-3-opus"],
  authProfiles: [
    { id: "ap-key", connectionId: "anthropic", mode: "api-key", label: "API Key", status: "configured" },
  ],
};

const FIXTURE_OFF: Provider = {
  ...FIXTURE_OK,
  status: "off",
  authProfiles: [
    { id: "ap-key", connectionId: "anthropic", mode: "api-key", label: "API Key", status: "missing" },
  ],
};

// A user-created openai-compatible connection (custom: prefix) — editable
// baseUrl + model-id list, deletable.
const FIXTURE_CUSTOM: Provider = {
  id: "custom:qwen",
  name: "Qwen",
  mark: "Q",
  tint: "oklch(0.82 0.08 268 / 0.18)",
  detail: "2 个模型",
  status: "off",
  auth: "apiKey",
  endpoint: "https://dashscope.aliyuncs.com/compatible-mode/v1",
  models: ["qwen-max", "qwen-plus"],
  authProfiles: [
    { id: "ap-key", connectionId: "custom:qwen", mode: "api-key", label: "API Key", status: "missing" },
  ],
};

function resetAllMocks() {
  saveCredentialMock.mockClear();
  deleteCredentialMock.mockClear();
  updateConnectionMock.mockClear();
  deleteConnectionMock.mockClear();
  testMock.mockClear();
  // Restore default test resolution shape after any per-test overrides.
  testMock.mockImplementation(async () => ({
    ok: true,
    provider: "anthropic",
    model: "claude-3-5-sonnet",
    message: "OK",
  }));
}

describe("ProviderModal", () => {
  beforeEach(() => {
    document.body.innerHTML = '<div class="content"></div>';
    resetAllMocks();
  });

  it("PROV-01 renders cred block without section header", () => {
    const { container } = render(<ProviderModal prov={FIXTURE_OK} onClose={() => {}} />);
    const headless = container.querySelector(".pdraw-section--headless");
    expect(headless).toBeTruthy();
    expect(headless?.querySelector(".pdraw-section-h")).toBeNull();
    expect(headless?.querySelector(".cred-form")).toBeTruthy();
  });

  it("PROV-02 renders cred-field with cred-input-wrap and eye-toggle", () => {
    const { container } = render(<ProviderModal prov={FIXTURE_OFF} onClose={() => {}} />);

    const fields = container.querySelectorAll(".cred-field");
    expect(fields.length).toBeGreaterThanOrEqual(1);

    const apiKeyField = fields[0];
    const input = apiKeyField.querySelector("input.cred-input") as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(input.type).toBe("password");

    const toggleBtn = apiKeyField.querySelector("button.cred-input-btn") as HTMLButtonElement;
    expect(toggleBtn).toBeTruthy();

    act(() => {
      fireEvent.click(toggleBtn);
    });
    expect(input.type).toBe("text");

    act(() => {
      fireEvent.click(toggleBtn);
    });
    expect(input.type).toBe("password");
  });

  it("PROV-03 测试连接 chip flips to chip-success on ok response", async () => {
    const { container } = render(<ProviderModal prov={FIXTURE_OK} onClose={() => {}} />);

    const credTest = container.querySelector(".cred-test");
    expect(credTest).toBeTruthy();

    const testBtn = Array.from(credTest!.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("测试连接"),
    );
    expect(testBtn).toBeTruthy();

    await act(async () => {
      fireEvent.click(testBtn!);
    });

    await waitFor(() => {
      expect(testMock).toHaveBeenCalledTimes(1);
      const chip = container.querySelector(".cred-test .chip-success");
      expect(chip).toBeTruthy();
      expect(chip?.textContent).toContain("连接正常");
    });
  });

  it("PROV-03 测试连接 chip flips to chip-warning on error", async () => {
    testMock.mockImplementation(async () => ({
      ok: false,
      provider: "anthropic",
      model: "claude-3-5-sonnet",
      message: "Invalid key",
    }));

    const { container } = render(<ProviderModal prov={FIXTURE_OK} onClose={() => {}} />);
    const testBtn = Array.from(container.querySelectorAll(".cred-test button")).find((b) =>
      b.textContent?.includes("测试连接"),
    );
    await act(async () => {
      fireEvent.click(testBtn!);
    });

    await waitFor(() => {
      const chip = container.querySelector(".cred-test .chip-warning");
      expect(chip).toBeTruthy();
      expect(chip?.textContent).toContain("Invalid key");
    });
  });

  it("PROV-04 可用模型 section renders the 2-col model rows without a 刷新 action", () => {
    const { container } = render(<ProviderModal prov={FIXTURE_OK} onClose={() => {}} />);

    const sections = container.querySelectorAll(".pdraw-section");
    const modelsSection = Array.from(sections).find((s) =>
      s.querySelector(".pdraw-section-t")?.textContent?.includes("可用模型"),
    );
    expect(modelsSection).toBeTruthy();

    // 刷新 was removed: the connection model has no live /v1/models fetch, so
    // re-reading a static (preset) or user-entered (custom) list is a no-op.
    const refreshBtn = Array.from(modelsSection!.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("刷新"),
    );
    expect(refreshBtn).toBeUndefined();

    // 3-col grid container + rows still present.
    expect(modelsSection!.querySelector(".pdraw-models")).toBeTruthy();
    const rows = modelsSection!.querySelectorAll(".pdraw-model-row");
    expect(rows.length).toBe(2);
  });

  it("PROV-05 高级 section collapsed by default; expands to show prov-adv-grid", () => {
    const { container } = render(<ProviderModal prov={FIXTURE_OK} onClose={() => {}} />);
    const advSection = Array.from(container.querySelectorAll(".pdraw-section")).find((s) =>
      s.querySelector(".pdraw-section-t")?.textContent?.includes("高级"),
    );
    expect(advSection).toBeTruthy();
    expect(advSection?.classList.contains("is-collapsed")).toBe(true);
    expect(container.querySelector(".prov-adv-grid")).toBeNull();

    const trigger = advSection!.querySelector(".pdraw-section-trigger") as HTMLButtonElement;
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    act(() => {
      fireEvent.click(trigger);
    });

    const grid = container.querySelector(".prov-adv-grid");
    expect(grid).toBeTruthy();
    expect(grid!.querySelectorAll(".prov-adv-row").length).toBeGreaterThanOrEqual(2);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
  });

  it("PROV-06 footer has 保存 on the right without a dismiss 取消", () => {
    const { container } = render(<ProviderModal prov={FIXTURE_OFF} onClose={() => {}} />);
    const foot = container.querySelector(".pdraw-foot");
    expect(foot).toBeTruthy();
    const buttons = Array.from(foot!.querySelectorAll("button"));
    const saveBtn = buttons.find((b) => b.textContent?.includes("保存"));
    expect(saveBtn).toBeTruthy();
    expect(saveBtn?.classList.contains("pdraw-foot-save")).toBe(true);
    const dismissCancel = buttons.find(
      (b) => b.textContent?.trim() === "取消" && !b.classList.contains("pdraw-danger"),
    );
    expect(dismissCancel).toBeUndefined();
  });

  it("saveStatus path: handleSave calls saveCredential and closes the modal", async () => {
    const onClose = mock(() => {});
    const onRefresh = mock(() => {});
    const { container } = render(
      <ProviderModal prov={FIXTURE_OFF} onClose={onClose} onRefresh={onRefresh} />,
    );

    const input = container.querySelector("input.cred-input") as HTMLInputElement;
    act(() => {
      fireEvent.change(input, { target: { value: "sk-ant-test-123" } });
    });

    const saveBtn = Array.from(container.querySelectorAll(".pdraw-foot button")).find((b) =>
      b.textContent?.includes("保存"),
    );
    expect(saveBtn).toBeTruthy();

    await act(async () => {
      fireEvent.click(saveBtn!);
    });

    await waitFor(() => {
      expect(saveCredentialMock).toHaveBeenCalledTimes(1);
      expect(saveCredentialMock.mock.calls[0][1]).toBe("anthropic");
      expect(saveCredentialMock.mock.calls[0][2]).toBe("sk-ant-test-123");
      expect(onRefresh).toHaveBeenCalled();
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("disconnect path: 断开连接 → 确认 → deleteCredential", async () => {
    const { container } = render(<ProviderModal prov={FIXTURE_OK} onClose={() => {}} />);

    const disconnectBtn = Array.from(container.querySelectorAll(".pdraw-foot button")).find((b) =>
      b.textContent?.includes("断开连接"),
    );
    expect(disconnectBtn).toBeTruthy();

    await act(async () => {
      fireEvent.click(disconnectBtn!);
    });

    const confirmBtn = Array.from(container.querySelectorAll(".pdraw-foot button")).find((b) =>
      b.textContent?.includes("确认断开"),
    );
    expect(confirmBtn).toBeTruthy();

    await act(async () => {
      fireEvent.click(confirmBtn!);
    });

    await waitFor(() => {
      expect(deleteCredentialMock).toHaveBeenCalledTimes(1);
      expect(deleteCredentialMock.mock.calls[0][1]).toBe("anthropic");
    });
  });

  it("endpoint persistence: editing API 端点 then 保存 PATCHes baseUrl", async () => {
    const onClose = mock(() => {});
    const onRefresh = mock(() => {});
    const { container } = render(
      <ProviderModal prov={FIXTURE_OK} onClose={onClose} onRefresh={onRefresh} />,
    );

    // FIXTURE_OK is connected → key starts masked; change only the endpoint.
    const endpointInput = Array.from(
      container.querySelectorAll("input.cred-input"),
    ).find((el) => (el as HTMLInputElement).value === "https://api.anthropic.com") as HTMLInputElement;
    expect(endpointInput).toBeTruthy();

    act(() => {
      fireEvent.change(endpointInput, { target: { value: "https://proxy.local/v1" } });
    });

    const saveBtn = Array.from(container.querySelectorAll(".pdraw-foot button")).find((b) =>
      b.textContent?.includes("保存"),
    ) as HTMLButtonElement;
    expect(saveBtn.disabled).toBe(false);

    await act(async () => {
      fireEvent.click(saveBtn);
    });

    await waitFor(() => {
      expect(updateConnectionMock).toHaveBeenCalledTimes(1);
      expect(updateConnectionMock.mock.calls[0][1]).toBe("anthropic");
      expect(updateConnectionMock.mock.calls[0][2]).toEqual({ baseUrl: "https://proxy.local/v1" });
      // Masked key → credential is NOT re-saved.
      expect(saveCredentialMock).not.toHaveBeenCalled();
      expect(onRefresh).toHaveBeenCalled();
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("endpoint validation: an invalid URL disables 保存 and shows a hint", () => {
    const { container } = render(<ProviderModal prov={FIXTURE_OK} onClose={() => {}} />);
    const endpointInput = Array.from(
      container.querySelectorAll("input.cred-input"),
    ).find((el) => (el as HTMLInputElement).value === "https://api.anthropic.com") as HTMLInputElement;

    act(() => {
      fireEvent.change(endpointInput, { target: { value: "not-a-url" } });
    });

    const saveBtn = Array.from(container.querySelectorAll(".pdraw-foot button")).find((b) =>
      b.textContent?.includes("保存"),
    ) as HTMLButtonElement;
    expect(saveBtn.disabled).toBe(true);
    expect(container.textContent).toContain("请输入合法的 http(s) URL");
  });

  it("models editing: custom connection 编辑模型列表 then 保存 PATCHes models", async () => {
    const onClose = mock(() => {});
    const onRefresh = mock(() => {});
    const { container } = render(
      <ProviderModal prov={FIXTURE_CUSTOM} onClose={onClose} onRefresh={onRefresh} />,
    );

    const textarea = container.querySelector("textarea.cred-input") as HTMLTextAreaElement;
    expect(textarea).toBeTruthy();
    expect(textarea.value).toBe("qwen-max\nqwen-plus");

    act(() => {
      fireEvent.change(textarea, { target: { value: "qwen-max\nqwen-turbo\nqwen-long" } });
    });

    const saveBtn = Array.from(container.querySelectorAll(".pdraw-foot button")).find((b) =>
      b.textContent?.includes("保存"),
    ) as HTMLButtonElement;
    expect(saveBtn.disabled).toBe(false);

    await act(async () => {
      fireEvent.click(saveBtn);
    });

    await waitFor(() => {
      expect(updateConnectionMock).toHaveBeenCalledTimes(1);
      expect(updateConnectionMock.mock.calls[0][1]).toBe("custom:qwen");
      expect(updateConnectionMock.mock.calls[0][2]).toEqual({
        models: ["qwen-max", "qwen-turbo", "qwen-long"],
      });
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("no-op save: connected preset with no edits just closes (no PATCH)", async () => {
    const onClose = mock(() => {});
    const { container } = render(<ProviderModal prov={FIXTURE_OK} onClose={onClose} />);

    // Masked key, untouched endpoint → save button stays disabled.
    const saveBtn = Array.from(container.querySelectorAll(".pdraw-foot button")).find((b) =>
      b.textContent?.includes("保存"),
    ) as HTMLButtonElement;
    expect(saveBtn.disabled).toBe(true);
    expect(updateConnectionMock).not.toHaveBeenCalled();
  });

  it("Modal-host integration: renders via the large Modal fallback host", () => {
    function Harness() {
      const triggerRef = useRef<HTMLButtonElement>(null);
      return (
        <>
          <button ref={triggerRef} type="button">
            open
          </button>
          <Modal
            open={true}
            size="large"
            triggerRef={triggerRef as React.RefObject<HTMLElement>}
            onClose={() => {}}
          >
            <ProviderModal prov={FIXTURE_OK} onClose={() => {}} />
          </Modal>
        </>
      );
    }

    render(<Harness />);

    const dialog = screen.getByRole("dialog");
    const content = document.querySelector(".content");
    expect(content?.contains(dialog)).toBe(true);
    expect(dialog.classList.contains("ed2-modal")).toBe(true);
    expect(dialog.querySelector(".pdraw-section.is-collapsed .pdraw-section-t")?.textContent).toContain(
      "高级",
    );
  });
});
