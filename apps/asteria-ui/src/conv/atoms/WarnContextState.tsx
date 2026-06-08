/**
 * WarnContextState — context-full warn banner (Slice 3).
 *
 * Design source: .design-handoff/project/shared/pages-conv.jsx StateSlice(kind='context-full')
 *                .design-handoff/project/shared/conv-extra.css .state-slice.is-warn
 *
 * Rendered at the end of the conv stream when convState=warn.
 * "上下文用量 87%" + 压缩 + 新建分支 buttons.
 *
 * NOTE (hotfix-2): at 1280×800 the warn banner may scroll below the viewport when
 * the conversation has multiple turns — this is a design feature (warn appears at
 * the end of the thread), not an app defect.
 */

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

export function WarnContextState() {
  return (
    <div className="state-slice is-warn">
      <WarnIcon />
      <div className="msg-col">
        <b>上下文用量 87%</b>
        <span>建议：压缩较早的工具回执，或新建分支对话以保留主线。</span>
      </div>
      <button className="btn btn-sm" type="button">
        压缩
      </button>
      <button className="btn btn-primary btn-sm" type="button">
        新建分支
      </button>
    </div>
  );
}
