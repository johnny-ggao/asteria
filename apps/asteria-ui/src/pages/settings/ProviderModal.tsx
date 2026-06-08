/**
 * ProviderModal — provider credential + model + advanced settings editor.
 *
 * Phase 6 D-02 / D-03:
 *  - Extracted from SetModels.tsx (was inline L28-660) into its own file.
 *  - Renders as a Modal CHILD; consumer (SetModels.tsx) wraps in
 *    `<Modal size="large">`, which supplies the .ed2 ed2-modal + scrim
 *    chrome. This component DOES NOT render its own scrim or modal wrapper.
 *  - 1:1 markup blueprint from design `.design-handoff/project/shared/pages-rest.jsx:306-501`:
 *      cred-field/cred-input-wrap (PROV-02)
 *      + cred-test (PROV-03) + pdraw-models 2-col (PROV-04)
 *      + prov-adv-grid (PROV-05) + footer 保存右对齐 (PROV-06).
 *  - Behavior is preserved verbatim from the prior inline implementation
 *    (D-02d): all useState shapes, useEffect dep lists, and async handlers
 *    are copied character-for-character; only class names and prior inline
 *    `style={{ boxShadow, transition }}` switches changed to CSS class hooks
 *    (D-02b). CSS class definitions land in Wave 3 (06-08 settings.css).
 *  - Forbidden drawer-side classes (the legacy keyrow + eye-toggle idiom)
 *    are gone (D-02c); the surviving `.pdraw-*` family matches the design
 *    bundle (pages-rest.jsx + conv-extra-4.css) and is intentional.
 */

import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { ToggleSimple, PdrawSection } from "./shared";
import { modelSettingsApi } from "../../api/modelSettings";
import type { UpdateConnection } from "../../api/modelSettings";
import { parseModels, isValidUrl } from "./AddConnectionModal";
import { useApiClient } from "../../runtime/RuntimeProvider";

export interface Provider {
  id: string;
  name: string;
  mark: string;
  tint: string;
  detail: string;
  status: "ok" | "off";
  auth: "apiKey" | "oauth";
  authModes?: string[];
  endpoint?: string;
  models?: string[];
  authProfiles?: any[];
}

export interface ProviderModalProps {
  prov: Provider;
  onClose: () => void;
  onRefresh?: () => void;
}

export function ProviderModal({
  prov,
  onClose,
  onRefresh,
}: ProviderModalProps) {
  const apiClient = useApiClient();
  const [key, setKey] = useState("");
  const [endpoint, setEndpoint] = useState(prov?.endpoint || "");
  const [modelsText, setModelsText] = useState(() => (prov?.models ?? []).join("\n"));
  const [show, setShow] = useState(false);
  const [autoRetry, setAutoRetry] = useState(true);

  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "success" | "error">("idle");
  const [saveErrorMsg, setSaveErrorMsg] = useState("");

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string; latencyMs?: number } | null>(null);

  const [showDisconnectConfirm, setShowDisconnectConfirm] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [disconnectError, setDisconnectError] = useState("");

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // User-created connections (custom: prefix) are deletable; presets are not.
  const isCustom = typeof prov?.id === "string" && prov.id.startsWith("custom:");

  const [prevProvId, setPrevProvId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<"api_key" | "oauth">(
    prov?.auth === "oauth" ? "oauth" : "api_key",
  );
  const [oauthConnecting, setOauthConnecting] = useState(false);
  const [oauthError, setOauthError] = useState("");

  useEffect(() => {
    if (prov) {
      if (prov.id !== prevProvId) {
        setEndpoint(prov.endpoint || "");
        setModelsText((prov.models ?? []).join("\n"));
        setKey(prov.status === "ok" ? "••••••••••••" : "");
        setSaveStatus("idle");
        setSaveErrorMsg("");
        setTestResult(null);
        setShowDisconnectConfirm(false);
        setDisconnectError("");
        setPrevProvId(prov.id);
        setActiveTab(prov.auth === "oauth" ? "oauth" : "api_key");
        setOauthConnecting(false);
        setOauthError("");
      }
    } else {
      setPrevProvId(null);
    }
  }, [prov, prevProvId]);

  const handleSave = async () => {
    if (!apiClient) {return;}
    const trimmedEndpoint = endpoint.trim();
    const hasNewKey = Boolean(key) && key !== "••••••••••••";

    // API keys are ASCII; a non-ASCII key is a paste accident (Chinese / full-width
    // chars) the backend rejects and that would otherwise crash header encoding.
    if (hasNewKey && /[^\x00-\x7F]/.test(key)) {
      setSaveStatus("error");
      setSaveErrorMsg("API Key 含非法字符(仅允许 ASCII),请检查是否误粘贴了中文、全角符号或空格。");
      return;
    }

    // Collect connection-level edits (baseUrl / models) into a single PATCH.
    const patch: UpdateConnection = {};
    if (trimmedEndpoint.length > 0 && trimmedEndpoint !== (prov.endpoint ?? "")) {
      if (!isValidUrl(trimmedEndpoint)) {
        setSaveStatus("error");
        setSaveErrorMsg("请输入合法的 http(s) URL。");
        return;
      }
      patch.baseUrl = trimmedEndpoint;
    }
    // The model-id list is only user-editable on custom connections; presets
    // carry a fixed catalog and have no models textarea.
    if (isCustom) {
      const parsed = parseModels(modelsText);
      if (parsed.join("\n") !== (prov.models ?? []).join("\n")) {
        patch.models = parsed;
      }
    }
    const hasPatch = Object.keys(patch).length > 0;

    // Nothing to persist (e.g. opened a connected preset and touched nothing).
    if (!hasNewKey && !hasPatch) {
      onClose();
      return;
    }

    setSaving(true);
    setSaveStatus("idle");
    setSaveErrorMsg("");
    try {
      if (hasPatch) {
        await modelSettingsApi.updateConnection(apiClient, prov.id, patch);
      }
      if (hasNewKey) {
        await modelSettingsApi.saveCredential(apiClient, prov.id, key);
      }
      setSaveStatus("success");
      onRefresh?.();
      onClose();
    } catch (err: any) {
      setSaveStatus("error");
      setSaveErrorMsg(err?.message || "保存失败，请检查输入是否正确。");
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (!apiClient) {return;}
    setTesting(true);
    setTestResult(null);
    const testModel = prov.models && prov.models.length > 0 ? prov.models[0] : "test-model";
    const modelRef = `${prov.id}/${testModel}`;
    try {
      if (activeTab === "api_key" && key && key !== "••••••••••••") {
        await modelSettingsApi.saveCredential(apiClient, prov.id, key);
        setSaveStatus("success");
        onRefresh?.();
      }
      const res = await modelSettingsApi.test(apiClient, { modelRef });
      setTestResult({ ok: res.ok, message: res.message });
    } catch (err: any) {
      setTestResult({ ok: false, message: err?.message || "网络请求异常，测试连接失败。" });
    } finally {
      setTesting(false);
    }
  };

  const handleDisconnect = async () => {
    if (!apiClient) {return;}
    setDisconnecting(true);
    setDisconnectError("");
    try {
      const profileId = prov.authProfiles?.find((p: any) => p.mode === "api-key")?.id;
      await modelSettingsApi.deleteCredential(apiClient, prov.id, profileId ?? `${prov.id}-api-key`);
      setKey("");
      setShowDisconnectConfirm(false);
      onRefresh?.();
    } catch (err: any) {
      setDisconnectError(err?.message || "断开失败，请重试。");
    } finally {
      setDisconnecting(false);
    }
  };

  const handleDeleteConnection = async () => {
    if (!apiClient) {return;}
    setDeleting(true);
    setDeleteError("");
    try {
      await modelSettingsApi.deleteConnection(apiClient, prov.id);
      onRefresh?.();
      onClose();
    } catch (err: any) {
      setDeleteError(err?.message || "删除连接失败，请重试。");
      setDeleting(false);
    }
  };

  const handleOpenAiLogin = async () => {
    setOauthConnecting(true);
    setOauthError("");
    try {
      await invoke("start_chatgpt_login");
      onRefresh?.();
      let attempts = 0;
      const interval = setInterval(() => {
        attempts++;
        onRefresh?.();
        if (attempts > 15) {
          clearInterval(interval);
        }
      }, 3000);
    } catch (err: any) {
      setOauthError(err?.message || "拉起浏览器登录失败，请确保在 Vulture 桌面客户端运行。");
    } finally {
      setOauthConnecting(false);
    }
  };

  const handleOpenAiLogout = async () => {
    setOauthConnecting(true);
    setOauthError("");
    try {
      await invoke("sign_out_chatgpt");
      onRefresh?.();
    } catch (err: any) {
      setOauthError(err?.message || "退出登录失败，请重试。");
    } finally {
      setOauthConnecting(false);
    }
  };

  // Dirty/validity flags drive the footer 保存 button and the inline endpoint
  // hint. A connected preset arrives with key === "••••••••••••" (masked), so a
  // pure baseUrl/models edit must still be savable without re-entering the key.
  const trimmedEndpoint = endpoint.trim();
  const endpointInvalid = trimmedEndpoint.length > 0 && !isValidUrl(trimmedEndpoint);
  const endpointDirty = trimmedEndpoint.length > 0 && trimmedEndpoint !== (prov.endpoint ?? "");
  const modelsDirty =
    isCustom && parseModels(modelsText).join("\n") !== (prov.models ?? []).join("\n");
  const hasNewKey = Boolean(key) && key !== "••••••••••••";
  // A pasted key with non-ASCII chars (中文 / 全角) is rejected by the backend and
  // would crash Authorization header encoding — block save + surface an inline hint.
  const keyInvalid = hasNewKey && /[^\x00-\x7F]/.test(key);
  const canSave = !saving && !endpointInvalid && !keyInvalid && (hasNewKey || endpointDirty || modelsDirty);

  // Auth modes are the ADR-0004 wire values (chatgpt-oauth / api-key), not the
  // legacy oauth / api_key strings.
  const hasOAuthProfile = prov.authProfiles?.some((p: any) => p.mode === "chatgpt-oauth");
  const oauthProfile = prov.authProfiles?.find((p: any) => p.mode === "chatgpt-oauth");
  const apiKeyProfile = prov.authProfiles?.find((p: any) => p.mode === "api-key");
  const oauthUiState =
    oauthProfile?.status === "configured"
      ? "configured"
      : oauthProfile?.status === "expired"
        ? "expired"
        : "idle";
  const oauthCanTest = oauthProfile?.status === "configured";

  return (
    <>
      <header className="pdraw-h">
        <div className="pdraw-h-mark" data-prov-tint={prov.tint}>
          {prov.mark}
        </div>
        <div className="pdraw-h-text">
          <div className="pdraw-h-name">
            {prov.name}
            <span className="set2-auth-tag meta-mono">
              {prov.auth === "oauth" ? "OAuth" : "API Key"}
            </span>
          </div>
          <div className="pdraw-h-sub meta-mono">
            {prov.status === "ok" ? (
              <>
                <span className="chip-dot is-ok" /> 已连接 · {prov.detail}
              </>
            ) : (
              <>未连接 · 配置后即可在智能体里选用</>
            )}
          </div>
        </div>
        <button
          className="btn-icon"
          onClick={onClose}
          title="关闭(Esc)"
          aria-label="关闭"
          type="button"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
          >
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </header>

      <div className="pdraw-body">
        <PdrawSection>
          {hasOAuthProfile && (
            <div className="pmod-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "api_key"}
                className={"pmod-tab" + (activeTab === "api_key" ? " is-active" : "")}
                onClick={() => {
                  setActiveTab("api_key");
                  setTestResult(null);
                }}
              >
                API Key 接入
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "oauth"}
                className={"pmod-tab" + (activeTab === "oauth" ? " is-active" : "")}
                onClick={() => {
                  setActiveTab("oauth");
                  setTestResult(null);
                }}
              >
                网页账户登录(OAuth)
              </button>
            </div>
          )}

          {activeTab === "api_key" ? (
            <div className="cred-form">
              <div className="cred-fields-row">
                <label className="cred-field">
                  <div className="cred-field-h">
                    <span className="cred-field-l">API Key</span>
                    <span className="cred-field-hint meta-mono">sk-ant-…</span>
                  </div>
                  <div className="cred-input-wrap">
                    <input
                      className="cred-input"
                      type={show ? "text" : "password"}
                      value={key}
                      onChange={(e) => setKey(e.target.value)}
                      placeholder="sk-ant-..."
                      spellCheck={false}
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      className="cred-input-btn"
                      onClick={() => setShow((s) => !s)}
                      title={show ? "隐藏" : "显示"}
                      aria-label={show ? "隐藏 API Key" : "显示 API Key"}
                    >
                      {show ? (
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 16 16"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                        >
                          <path d="M2 8s2.5-4.5 6-4.5S14 8 14 8s-2.5 4.5-6 4.5S2 8 2 8zM3 3l10 10" />
                        </svg>
                      ) : (
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 16 16"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                        >
                          <path d="M2 8s2.5-4.5 6-4.5S14 8 14 8s-2.5 4.5-6 4.5S2 8 2 8z" />
                          <circle cx="8" cy="8" r="1.8" />
                        </svg>
                      )}
                    </button>
                  </div>
                  {keyInvalid && (
                    <div role="alert" className="cred-field-status is-error">
                      API Key 含非法字符(仅允许 ASCII),请检查是否误粘贴了中文、全角符号或空格。
                    </div>
                  )}
                  {saveStatus === "success" && (
                    <div role="status" className="cred-field-status is-ok">
                      已保存并生效。
                    </div>
                  )}
                  {saveStatus === "error" && (
                    <div role="alert" className="cred-field-status is-error">
                      {saveErrorMsg}
                    </div>
                  )}
                </label>

                <label className="cred-field">
                  <div className="cred-field-h">
                    <span className="cred-field-l">API 端点</span>
                    <span className="cred-field-hint meta-mono">自托管或代理时可改</span>
                  </div>
                  <div className="cred-input-wrap">
                    <input
                      className="cred-input"
                      value={endpoint}
                      onChange={(e) => setEndpoint(e.target.value)}
                      placeholder="https://api.example.com"
                      spellCheck={false}
                      autoComplete="off"
                    />
                  </div>
                  {endpointInvalid && (
                    <div role="alert" className="cred-field-status is-error">
                      请输入合法的 http(s) URL。
                    </div>
                  )}
                </label>
              </div>

              <div className="cred-test">
                {testResult && (
                  <span
                    role={testResult.ok ? "status" : "alert"}
                    className={
                      "chip " + (testResult.ok ? "chip-success" : "chip-warning")
                    }
                  >
                    {testResult.ok
                      ? `连接正常 · ${testResult.message}${testResult.latencyMs ? ` · ${testResult.latencyMs} ms` : ""}`
                      : `连接失败：${testResult.message}`}
                  </span>
                )}
                <button
                  className="btn btn-sm"
                  type="button"
                  onClick={handleTest}
                  disabled={
                    testing ||
                    (!key && apiKeyProfile?.status !== "configured" && prov.status !== "ok")
                  }
                >
                  {testing ? "测试中..." : "测试连接"}
                </button>
              </div>
            </div>
          ) : (
            <div className="cred-form cred-form--oauth">
              {prov.id === "openai" ? (
                <>
                  <div
                    className={"oauth-panel oauth-panel--" + oauthUiState}
                  >
                    <div className="oauth-panel-main">
                      <span
                        className={
                          "oauth-panel-dot chip-dot" +
                          (oauthUiState === "configured"
                            ? " is-ok"
                            : oauthUiState === "expired"
                              ? " is-warn"
                              : "")
                        }
                        aria-hidden="true"
                      />
                      <div className="oauth-panel-copy">
                        <div className="oauth-panel-title">
                          {oauthUiState === "configured"
                            ? "ChatGPT 网页账户已连接"
                            : oauthUiState === "expired"
                              ? "网页登录已过期"
                              : "使用 ChatGPT 网页账户"}
                        </div>
                        <p className="oauth-panel-desc">
                          {oauthUiState === "configured"
                            ? "已通过 PKCE 完成授权，可直接使用网页端通道。"
                            : oauthUiState === "expired"
                              ? "会话已失效，请重新登录以恢复模型连接。"
                              : "无需 API Key，通过浏览器安全登录即可启用网页端通道。"}
                        </p>
                        {oauthUiState === "configured" && (
                          <dl className="oauth-panel-meta">
                            {oauthProfile?.email && (
                              <div className="oauth-panel-meta-row">
                                <dt>绑定邮箱</dt>
                                <dd className="meta-mono">{oauthProfile.email}</dd>
                              </div>
                            )}
                            {oauthProfile?.expiresAt && (
                              <div className="oauth-panel-meta-row">
                                <dt>有效期至</dt>
                                <dd className="meta-mono">
                                  {new Date(oauthProfile.expiresAt * 1000).toLocaleString(
                                    "zh-CN",
                                  )}
                                </dd>
                              </div>
                            )}
                          </dl>
                        )}
                      </div>
                    </div>
                    <div className="oauth-panel-actions">
                      {oauthUiState === "configured" ? (
                        <>
                          <button
                            className="btn btn-sm"
                            type="button"
                            onClick={handleOpenAiLogin}
                            disabled={oauthConnecting}
                          >
                            {oauthConnecting ? "拉起浏览器中..." : "重新登录"}
                          </button>
                          <button
                            className="btn btn-sm pdraw-danger"
                            type="button"
                            onClick={handleOpenAiLogout}
                            disabled={oauthConnecting}
                          >
                            {oauthConnecting ? "断开中..." : "退出登录"}
                          </button>
                        </>
                      ) : (
                        <button
                          className="btn btn-primary btn-sm"
                          type="button"
                          onClick={handleOpenAiLogin}
                          disabled={oauthConnecting}
                        >
                          {oauthConnecting
                            ? "拉起浏览器中..."
                            : oauthUiState === "expired"
                              ? "重新登录"
                              : "登录 ChatGPT 网页账号"}
                        </button>
                      )}
                    </div>
                  </div>

                  {oauthError && (
                    <div role="alert" className="cred-field-status is-error">
                      {oauthError}
                    </div>
                  )}

                  {oauthCanTest && (
                    <div className="cred-test">
                      {testResult && (
                        <span
                          role={testResult.ok ? "status" : "alert"}
                          className={
                            "chip " + (testResult.ok ? "chip-success" : "chip-warning")
                          }
                        >
                          {testResult.ok
                            ? `连接正常 · ${testResult.message}`
                            : `连接失败：${testResult.message}`}
                        </span>
                      )}
                      <button
                        className="btn btn-sm"
                        type="button"
                        onClick={handleTest}
                        disabled={testing}
                      >
                        {testing ? "测试中..." : "测试连接"}
                      </button>
                    </div>
                  )}
                </>
              ) : prov.id === "anthropic" ? (
                <div className="pmod-403">
                  <div className="pmod-403-h">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      aria-hidden="true"
                    >
                      <circle cx="8" cy="8" r="6" />
                      <path d="M8 5v4M8 11h.01" />
                    </svg>
                    <span className="pmod-403-title">暂未开放网页授权</span>
                  </div>
                  <div className="pmod-403-body">
                    {oauthProfile?.message ||
                      "由于 Anthropic 平台限制，目前仅支持 API Key 认证，暂未开放普通客户端 OAuth 授权通道。"}
                  </div>
                  <button className="btn btn-sm is-disabled" disabled type="button">
                    网页登录不可用
                  </button>
                </div>
              ) : (
                <div className="pdraw-scopes-hint">
                  此提供商不支持网页 OAuth 登录。
                </div>
              )}
            </div>
          )}
        </PdrawSection>

        {((prov.models && prov.models.length > 0) || isCustom) && (
          <PdrawSection
            title="可用模型"
            sub={isCustom ? "编辑此连接可用的模型 ID。" : "勾选要在这台机器上启用的模型。"}
          >
            {prov.models && prov.models.length > 0 && (
            <div className="pdraw-models">
              {prov.models.map((m) => (
                <div key={m} className="pdraw-model-row">
                  <label className="pdraw-model-l">
                    <input type="checkbox" defaultChecked />
                    <span className="meta-mono">{m}</span>
                  </label>
                </div>
              ))}
            </div>
            )}
            {isCustom && (
              <label className="cred-field">
                <div className="cred-field-h">
                  <span className="cred-field-l">编辑模型列表</span>
                  <span className="cred-field-hint meta-mono">每行一个模型 ID,保存后生效</span>
                </div>
                <div className="cred-input-wrap">
                  <textarea
                    className="cred-input"
                    value={modelsText}
                    onChange={(e) => setModelsText(e.target.value)}
                    placeholder={"qwen2.5-72b-instruct\nqwen-max"}
                    rows={4}
                    spellCheck={false}
                    autoComplete="off"
                  />
                </div>
              </label>
            )}
          </PdrawSection>
        )}

        <PdrawSection title="高级" sub="超时与重试。" collapsible defaultExpanded={false}>
          <div className="prov-adv-grid">
            <label className="prov-adv-row">
              <div className="prov-adv-l">
                <span className="prov-adv-label">请求超时</span>
                <span className="prov-adv-hint meta-mono">单次 API 调用最长等待</span>
              </div>
              <select className="input prov-adv-in" defaultValue="60" aria-label="请求超时">
                <option value="30">30 秒</option>
                <option value="60">60 秒</option>
                <option value="120">2 分钟</option>
              </select>
            </label>
            <label className="prov-adv-row prov-adv-row--toggle">
              <div className="prov-adv-l">
                <span className="prov-adv-label">自动重试</span>
                <span className="prov-adv-hint meta-mono">网络错误时最多 3 次</span>
              </div>
              <ToggleSimple
                checked={autoRetry}
                onChange={() => setAutoRetry((v) => !v)}
              />
            </label>
          </div>
        </PdrawSection>
      </div>

      <footer className="pdraw-foot">
        {isCustom && (
          <div className="pdraw-foot-l">
            {showDeleteConfirm ? (
              <>
                <span className="cred-field-status is-error">
                  确认删除此连接?将一并清除其本地凭据,且不可恢复。
                </span>
                <button
                  className="btn btn-sm pdraw-danger"
                  type="button"
                  onClick={handleDeleteConnection}
                  disabled={deleting}
                >
                  {deleting ? "删除中..." : "确认删除?"}
                </button>
                <button
                  className="btn btn-sm"
                  type="button"
                  onClick={() => setShowDeleteConfirm(false)}
                >
                  取消
                </button>
              </>
            ) : (
              <button
                className="btn btn-sm pdraw-danger"
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
              >
                删除连接
              </button>
            )}
            {deleteError && (
              <span role="alert" className="cred-field-status is-error">
                {deleteError}
              </span>
            )}
          </div>
        )}
        {prov.status === "ok" && !isCustom && (
          <div className="pdraw-foot-l">
            {showDisconnectConfirm ? (
              <>
                <span className="cred-field-status is-error">
                  确认断开连接？这会删除本地 Keychain 凭据。
                </span>
                <button
                  className="btn btn-sm pdraw-danger"
                  type="button"
                  onClick={handleDisconnect}
                  disabled={disconnecting}
                >
                  {disconnecting ? "断开中..." : "确认断开?"}
                </button>
                <button
                  className="btn btn-sm"
                  type="button"
                  onClick={() => setShowDisconnectConfirm(false)}
                >
                  取消
                </button>
              </>
            ) : (
              <button
                className="btn btn-sm pdraw-danger"
                type="button"
                onClick={() => setShowDisconnectConfirm(true)}
              >
                断开连接
              </button>
            )}
            {disconnectError && (
              <span role="alert" className="cred-field-status is-error">
                {disconnectError}
              </span>
            )}
          </div>
        )}
        <div className="pdraw-foot-spacer" aria-hidden="true" />
        <button
          className="btn btn-primary btn-sm pdraw-foot-save"
          type="button"
          onClick={handleSave}
          disabled={!canSave}
        >
          {saving ? "保存中..." : "保存"}
        </button>
      </footer>
    </>
  );
}
