import { useBrowserReadiness } from "../runtime/useBrowserReadiness";
import type { ApiClient } from "../runtime/apiClient";

export interface SetupGateProps {
  /**
   * Optional apiClient injection. Production mounts `<SetupGate />` with no
   * props and the readiness hook reads the client from RuntimeContext. Tests
   * inject a fake client so they exercise the real hook without mocking the
   * shared RuntimeProvider module (which would pollute the suite-wide module
   * registry). Mirrors the dependency-injection seam in useGatewayBootstrap.
   */
  apiClient?: ApiClient | null;
}

/**
 * SetupGate — the "环境设置" surface for first-launch Chrome provisioning
 * (D-15-02/03), governed by 15-UI-SPEC.md.
 *
 * Strictly NON-BLOCKING: it renders as a fixed bottom-right notice sibling of
 * AppWindow (never wraps/replaces it), so the app shell stays fully interactive
 * regardless of readiness state. It reads readiness from the backend HTTP
 * endpoint via useBrowserReadiness (backend-only carrier, NOT RuntimeDescriptor).
 *
 * States:
 * - ready / null     → render nothing (no success screen, no toast spam)
 * - setting_up       → spinner hero (.state-slice) + 环境设置中 badge + copy
 * - unavailable      → calm warning banner (.state-slice.is-warn) + reason + 重试设置
 * - hard error       → .msg-error block with {code}: {message}
 *
 * Security: the backend-supplied `reason` is rendered verbatim. This component
 * constructs NO path/token of its own — the backend already redacts
 * AGENT_BROWSER_HOME / secrets (Plan 15-02 T-15-08, threat T-15-15).
 */
export function SetupGate({ apiClient }: SetupGateProps = {}) {
  const { readiness, error, retry } = useBrowserReadiness(
    apiClient !== undefined ? { apiClient } : undefined,
  );

  // Hard error (a real ApiError) takes precedence over a stale readiness value.
  if (error) {
    return (
      <div className="setup-gate" role="status">
        <div className="msg-error">
          <div className="msg-error-head">
            <span className="msg-error-title">环境设置遇到问题</span>
          </div>
          <div className="msg-error-body">
            {error.code}: {error.message}
          </div>
        </div>
      </div>
    );
  }

  if (!readiness || readiness.state === "ready") {
    // Provisioning complete (or descriptor unresolved) — the gate dismisses
    // itself on the next poll without an app restart (D-15-06).
    return null;
  }

  if (readiness.state === "unavailable") {
    return (
      <div className="setup-gate" role="status">
        <div className="state-slice is-warn">
          <div className="msg-col">
            <b>浏览器能力暂不可用</b>
            <span>
              网页浏览环境未能完成设置（{readiness.reason ?? "未知原因"}）。其余功能不受影响;联网后点击下方"重试设置"或下次启动即可恢复。
            </span>
            {readiness.reason ? (
              <div className="msg-error-body">{readiness.reason}</div>
            ) : null}
          </div>
          <button type="button" className="btn btn-primary" onClick={retry}>
            重试设置
          </button>
        </div>
      </div>
    );
  }

  // setting_up — non-blocking in-progress hero.
  return (
    <div className="setup-gate" role="status">
      <div className="state-slice is-empty">
        <div className="hero">
          <div className="tag-mono is-brand">
            <span className="sas-spin" aria-hidden="true" />
            环境设置中
          </div>
          <h2>正在设置环境…</h2>
          <p>
            首次启动正在后台准备浏览器运行环境（下载 Chrome for Testing），稍候即可使用网页浏览能力。其他功能现在就能正常使用。
          </p>
        </div>
      </div>
    </div>
  );
}
