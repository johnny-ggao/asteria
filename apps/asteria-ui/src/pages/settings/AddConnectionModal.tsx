/**
 * AddConnectionModal — create a user-defined openai-compatible connection
 * (ADR-0004 open connection model). Any OpenAI-protocol endpoint (qwen /
 * DeepSeek / vLLM / a proxy) is reachable by name + base URL + a list of model
 * ids the user types — there is no live /v1/models fetch.
 *
 * Rendered inside the shared <Modal> host by SetModels. Presentational + local
 * form state only; persistence goes through modelSettingsApi.createConnection.
 */

import { useState } from "react";
import { useApiClient } from "../../runtime/RuntimeProvider";
import { modelSettingsApi } from "../../api/modelSettings";

export interface AddConnectionModalProps {
  onClose: () => void;
  /** Called after a successful create so the parent can refresh the catalog. */
  onCreated?: () => void;
}

export function parseModels(text: string): string[] {
  return text
    .split(/[\n,]/)
    .map((m) => m.trim())
    .filter((m) => m.length > 0);
}

export function isValidUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function AddConnectionModal({ onClose, onCreated }: AddConnectionModalProps) {
  const apiClient = useApiClient();
  const [name, setName] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [modelsText, setModelsText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const trimmedName = name.trim();
  const trimmedUrl = baseUrl.trim();
  const canSubmit = trimmedName.length > 0 && isValidUrl(trimmedUrl) && !saving;

  const handleCreate = async () => {
    if (!apiClient || !canSubmit) {return;}
    setSaving(true);
    setError("");
    try {
      await modelSettingsApi.createConnection(apiClient, {
        name: trimmedName,
        baseUrl: trimmedUrl,
        models: parseModels(modelsText),
      });
      onCreated?.();
      onClose();
    } catch (err: any) {
      setError(err?.message || "创建连接失败，请检查名称与 Base URL 后重试。");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <header className="pdraw-h">
        <div className="pdraw-h-text">
          <div className="pdraw-h-name">添加自定义连接</div>
          <div className="pdraw-h-sub meta-mono">
            兼容 OpenAI 协议的任意端点(qwen / DeepSeek / 本地 / 代理)
          </div>
        </div>
        <button
          className="btn-icon"
          onClick={onClose}
          title="关闭(Esc)"
          aria-label="关闭"
          type="button"
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </header>

      <div className="pdraw-body">
        <div className="cred-form">
          <label className="cred-field">
            <div className="cred-field-h">
              <span className="cred-field-l">名称</span>
              <span className="cred-field-hint meta-mono">显示用</span>
            </div>
            <div className="cred-input-wrap">
              <input
                className="cred-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例如:Qwen / 本地 vLLM"
                spellCheck={false}
                autoComplete="off"
              />
            </div>
          </label>

          <label className="cred-field">
            <div className="cred-field-h">
              <span className="cred-field-l">Base URL</span>
              <span className="cred-field-hint meta-mono">OpenAI 兼容端点</span>
            </div>
            <div className="cred-input-wrap">
              <input
                className="cred-input"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://dashscope.aliyuncs.com/compatible-mode/v1"
                spellCheck={false}
                autoComplete="off"
              />
            </div>
            {trimmedUrl.length > 0 && !isValidUrl(trimmedUrl) && (
              <div role="alert" className="cred-field-status is-error">
                请输入合法的 http(s) URL。
              </div>
            )}
          </label>

          <label className="cred-field">
            <div className="cred-field-h">
              <span className="cred-field-l">模型 ID</span>
              <span className="cred-field-hint meta-mono">每行一个,可留空稍后补</span>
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

          {error && (
            <div role="alert" className="cred-field-status is-error">
              {error}
            </div>
          )}
        </div>
      </div>

      <footer className="pdraw-foot">
        <div className="pdraw-foot-spacer" />
        <button className="btn btn-sm" type="button" onClick={onClose}>
          取消
        </button>
        <button
          className="btn btn-primary btn-sm"
          type="button"
          onClick={handleCreate}
          disabled={!canSubmit}
        >
          {saving ? "创建中..." : "创建连接"}
        </button>
      </footer>
    </>
  );
}
