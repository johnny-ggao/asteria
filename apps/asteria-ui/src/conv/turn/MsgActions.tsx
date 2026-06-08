/**
 * MsgActions — assistant / user message footer toolbar (CONV-04).
 *
 * Design source: .design-handoff/project/shared/conv-atoms.jsx:33-55 (MsgActions JSX + Icon set)
 *                .design-handoff/project/shared/conv-extra-4.css:51-124 (.msg-actions rules)
 *
 * Behavior:
 *  - Always visible (CONV-04 永显):design CSS 默认 hover-reveal (opacity:0 / 绝对定位),
 *    本组件配套 atoms.css 中 .msg-actions 段已 override 为 opacity:1; pointer-events:auto;
 *    transform:none — UI 不依赖 hover 触发。
 *  - side="assist":3 个 icon-only button (copy / like / dislike) + 可选 token tag。
 *  - side="user":2 个带文字 label 的 button (复制 / 重试),不渲染 token tag。
 *  - tokens 渲染边界 (D-01a):tokens === undefined OR tokens === "" → 不渲染
 *    `.msg-actions-tokens`;否则 `<span class="msg-actions-tokens">{tokens}<span class="unit">tok</span></span>`。
 *  - 数字 → 文本格式化由 `formatTokens` 单独导出处理(>=1000 始终 1 位小数,与 D-01b
 *    `2.4k tok` 字面一致)。
 */

import type { MouseEventHandler } from "react";

// ─── formatTokens helper (D-01b token format, >=1000 keeps 1 decimal) ────────

/**
 * Format raw token count to display string.
 * - undefined → undefined (MsgActions 不渲染 .msg-actions-tokens)
 * - <1000 → String(n) (e.g. 0 → "0", 940 → "940")
 * - >=1000 → Math.round(n/100)/10 then toFixed(1) + "k" (e.g. 1000 → "1.0k",
 *   1050 → "1.1k", 2412 → "2.4k", 12345 → "12.3k")
 *
 * Format 锁定 >=1000 永远 1 位小数 (含 .0),避免与设计稿 `2.4k tok` 视觉不一致。
 */
export function formatTokens(total: number | undefined): string | undefined {
  if (total === undefined) {return undefined;}
  if (total < 1000) {return String(total);}
  const k = Math.round(total / 100) / 10;
  return `${k.toFixed(1)}k`;
}

// ─── inline SVG icons (analog PlanFold IconChev / IconDoneRing pattern) ──────
// Path data 拷自 .design-handoff/project/shared/conv-atoms.jsx:9-13.

function IconCopy() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="4" y="4" width="9" height="9" rx="1.5" />
      <path d="M3 11V3a1 1 0 0 1 1-1h7" />
    </svg>
  );
}

function IconThumbUp() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5.5 7.5 8 2.5a1.5 1.5 0 0 1 2.85.69V6.5h2.3a1.5 1.5 0 0 1 1.48 1.74l-.7 4.4A1.5 1.5 0 0 1 12.45 14H5.5" />
      <path d="M5.5 7.5H2.5v6.5h3z" />
    </svg>
  );
}

function IconThumbDn() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5.5 8.5 8 13.5a1.5 1.5 0 0 0 2.85-.69V9.5h2.3a1.5 1.5 0 0 0 1.48-1.74l-.7-4.4A1.5 1.5 0 0 0 12.45 2H5.5" />
      <path d="M5.5 8.5H2.5V2h3z" />
    </svg>
  );
}

function IconRedo() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M14 8a6 6 0 1 1-2-4.5L14 5" />
      <path d="M14 2v3h-3" />
    </svg>
  );
}

// ─── props ───────────────────────────────────────────────────────────────────

export interface MsgActionsProps {
  side?: "user" | "assist";
  /** Already-formatted token display string. Pass via {@link formatTokens}. */
  tokens?: string;
  onCopy?: MouseEventHandler<HTMLButtonElement>;
  onLike?: MouseEventHandler<HTMLButtonElement>;
  onDislike?: MouseEventHandler<HTMLButtonElement>;
  /** user side 重试。assist side 忽略。 */
  onRetry?: MouseEventHandler<HTMLButtonElement>;
}

// ─── component ───────────────────────────────────────────────────────────────

export function MsgActions({
  side = "assist",
  tokens,
  onCopy,
  onLike,
  onDislike,
  onRetry,
}: MsgActionsProps): JSX.Element {
  if (side === "user") {
    return (
      <div className="msg-actions is-user">
        <button type="button" title="复制" onClick={onCopy}>
          <IconCopy />
          <span className="lbl">复制</span>
        </button>
        <button type="button" title="重试" onClick={onRetry}>
          <IconRedo />
          <span className="lbl">重试</span>
        </button>
      </div>
    );
  }
  const showTokens = tokens !== undefined && tokens !== "";
  return (
    <div className="msg-actions is-assist">
      <button type="button" title="复制" onClick={onCopy}>
        <IconCopy />
      </button>
      <button type="button" title="点赞" onClick={onLike}>
        <IconThumbUp />
      </button>
      <button type="button" title="点踩" onClick={onDislike}>
        <IconThumbDn />
      </button>
      {showTokens && (
        <span className="msg-actions-tokens" title="本轮 token 消耗">
          {tokens}
          <span className="unit">tok</span>
        </span>
      )}
    </div>
  );
}
