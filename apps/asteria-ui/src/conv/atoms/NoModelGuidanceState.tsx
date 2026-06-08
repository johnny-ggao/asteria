/**
 * NoModelGuidanceState — guidance warn banner for when no model is configured (Plan 14-06).
 *
 * Design source: Clone of WarnContextState.tsx
 *                .design-handoff/project/shared/conv-extra.css .state-slice.is-warn
 *
 * Rendered when run.terminalReason === "no-model" or upfront check is true.
 * role="status" (guidance, NOT alert/error).
 */

interface NoModelGuidanceStateProps {
  onConfigure: () => void;
}

function WarnIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 1l7 13H1z" />
      <path d="M8 6v3M8 11v.5" />
    </svg>
  );
}

export function NoModelGuidanceState({ onConfigure }: NoModelGuidanceStateProps) {
  return (
    <div className="state-slice is-warn" role="status">
      <WarnIcon />
      <div className="msg-col">
        <b>还没有配置模型</b>
        <span>去 设置 → 模型 连接一个提供商并选好默认模型，就能开始对话了。</span>
      </div>
      <button className="btn btn-primary btn-sm" type="button" onClick={onConfigure}>
        去配置模型
      </button>
    </div>
  );
}
