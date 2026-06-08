/**
 * ErrorState — error render block (Slice 3).
 *
 * Design source: .design-handoff/project/shared/conv-atoms-extra.jsx ErrorBlock
 *                .design-handoff/project/shared/conv-extra-2.css .msg-error rules
 *
 * Rendered in the conv stream when fidelity=error or a real error occurs.
 */

function ErrIcon() {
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
      <circle cx="8" cy="8" r="6" />
      <path d="M8 5v3.5M8 11v.5" />
    </svg>
  );
}

export interface ErrorStateProps {
  kind?: "model" | "network" | "tool";
  title?: string;
  detail?: string;
  retryable?: boolean;
}

export function ErrorState({
  kind = "model",
  title = "生成回复时出错",
  detail = "服务暂时不可用，请稍后重试。",
  retryable = true,
}: ErrorStateProps) {
  return (
    <div className={`msg-error is-${kind}`}>
      <div className="msg-error-head">
        <ErrIcon />
        <span className="msg-error-title">{title}</span>
        <span className="msg-error-kind meta-mono">{kind}</span>
      </div>
      <div className="msg-error-body">{detail}</div>
      <div className="msg-error-foot">
        {retryable && (
          <button className="btn btn-sm btn-primary" type="button">
            重试
          </button>
        )}
        <button className="btn btn-sm" type="button">
          查看完整日志
        </button>
        <button className="btn btn-sm" type="button">
          复制错误
        </button>
      </div>
    </div>
  );
}
