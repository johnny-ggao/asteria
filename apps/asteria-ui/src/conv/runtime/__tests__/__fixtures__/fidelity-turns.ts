/**
 * fidelity-turns.ts — mock turn fixtures driving Phase 3 D-04 pixel-fidelity
 * screenshots (4 atoms + 6 PageConv scenes = 10 PNG).
 *
 * Consumed by App.tsx fidelity reader (top-level `?fidelity=<state>` hook).
 *
 * W-05 token injection contract:
 *   - `done-turn` scene MUST set `tokenTotal = 2412` → MsgActions renders "2.4k tok"
 *     (formatTokens(2412) === "2.4k"). Production runtime has no usage emit yet,
 *     so this is the only way to capture the visual.
 *   - `multi-step-plan` scene MUST set `tokenTotal = 2412` for the same reason.
 *   - running-only scenes (`running-turn`, `streaming-cursor`, `thinking-open`)
 *     intentionally OMIT `tokenTotal` — MsgTurn does not render MsgActions while
 *     status === "running", so token tag visibility is decoupled from the field.
 *   - `user-turn-with-skill` scene is a user bubble — no MsgTurn, no token tag.
 */

import type { MsgTurnProps, PlanStep } from "../../../turn/types";
import type { SkillChipData } from "../../../composer/SkillChip";

// ─── plan step shapes reused across scenes ────────────────────────────────────

const RUNNING_PLAN: PlanStep[] = [
  {
    kind: "think",
    label: "审视当前页面结构",
    state: "done",
    duration: "1.2s",
    detail: "解析 PageConv 已有 fidelity 分支与 mock turn 形态。",
  },
  {
    kind: "tool",
    label: "运行 lint",
    target: "oxlint apps/frontend",
    state: "running",
    note: "执行中",
  },
  {
    kind: "edit",
    label: "更新 README",
    target: "screenshots/README.md",
    state: "pending",
  },
];

const DONE_PLAN: PlanStep[] = [
  {
    kind: "think",
    label: "梳理 token 拆解策略",
    state: "done",
    duration: "1.8s",
  },
  {
    kind: "tool",
    label: "运行 typecheck",
    target: "bun run typecheck",
    state: "done",
    duration: "4.6s",
  },
  {
    kind: "edit",
    label: "写入 atoms.css",
    target: "apps/frontend/src/styles/10-conv/atoms.css",
    state: "done",
    duration: "0.9s",
  },
];

const MULTI_STEP_PLAN: PlanStep[] = [
  {
    kind: "think",
    label: "拆解视觉验收 10 张截图清单",
    state: "done",
    duration: "2.1s",
    detail:
      "4 张原子(MsgActions / Cursor / Thinking split / MsgUserBubble)+ 6 张 PageConv 场景。",
  },
  {
    kind: "tool",
    label: "运行 fidelity capture",
    target: "node apps/frontend/scripts/capture-app-screens.mjs",
    state: "done",
    duration: "12.4s",
    args: "--phase 03 --out screenshots/",
    result: "wrote 10 PNG files (4 atom + 6 scene)",
  },
  {
    kind: "edit",
    label: "写 screenshots/README.md",
    target: ".planning/phases/03-page-conv-plan-reply/screenshots/README.md",
    state: "done",
    duration: "0.8s",
  },
];

// ─── PageConv scene fixtures ──────────────────────────────────────────────────

const RUNNING_REPLY_TEXT = "";

const DONE_REPLY_TEXT =
  "好的,我已经梳理 Vulture 设计语言的 token 体系。三层级联架构(基础 token → 密度/accent 变体 → macOS 覆盖)在 `tokens-macos.css` 中锁定最终视觉值。";

const STREAMING_REPLY_TEXT =
  "正在分析三层 CSS 级联架构。基础 token 层提供原子值,密度/accent 变体层处理状态切换,最终";

const THINKING_OPEN_REPLY_TEXT =
  "已确认 thinking 段需要在 head + body 都展开时验证 border-left dashed hairline 与 chev 90° 旋转。";

/**
 * MsgTurn props for each PageConv scene.
 * Note: only assist-side scenes have MsgTurnProps; user-side scenes
 * are described via `userBubble` blocks below.
 */
export const SCENE_TURN_PROPS: Record<string, MsgTurnProps> = {
  "running-turn": {
    plan: RUNNING_PLAN,
    replyText: RUNNING_REPLY_TEXT,
    status: "running",
    duration: undefined,
    memoryKeys: [],
    // tokenTotal intentionally omitted — running 态不挂 footer
  },
  "done-turn": {
    plan: DONE_PLAN,
    replyText: DONE_REPLY_TEXT,
    status: "done",
    duration: "7.3s",
    memoryKeys: [],
    // W-05: 显式注入 token 让 `2.4k tok` 可见(production 后端 usage emit 后会接管)
    tokenTotal: 2412,
  },
  "streaming-cursor": {
    plan: RUNNING_PLAN,
    replyText: STREAMING_REPLY_TEXT,
    status: "running",
    duration: undefined,
    memoryKeys: [],
  },
  "thinking-open": {
    // running 内嵌一个 think kind step;Thinking 原子 split-view 在 atom 截图覆盖,
    // 这里靠 replyText 段说明 thinking 状态(scene 校验 PlanFold 内 think step)
    plan: [
      {
        kind: "think",
        label: "思考 Phase 3 pixel-fidelity 验收路径",
        state: "running",
        note: "正在分析",
        detail:
          "需要确认 atom split-view 单 PNG 内左半 closed / 右半 open;chev 旋转角度差异是验收关键。",
      },
      ...RUNNING_PLAN.slice(1),
    ],
    replyText: THINKING_OPEN_REPLY_TEXT,
    status: "running",
    duration: undefined,
    memoryKeys: [],
  },
  "multi-step-plan": {
    plan: MULTI_STEP_PLAN,
    replyText:
      "全部 10 张 PNG 已落盘;请按 README 检查点逐项验收并回写 `approved` / BLOCK。",
    status: "done",
    duration: "16.2s",
    memoryKeys: [],
    // W-05: 同 done-turn,注入 tokenTotal 让 `2.4k tok` 在 footer 可见
    tokenTotal: 2412,
  },
};

// ─── User-bubble scene fixture ────────────────────────────────────────────────

export interface UserBubbleSceneFixture {
  text: string;
  skills: SkillChipData[];
}

export const USER_BUBBLE_SCENE: UserBubbleSceneFixture = {
  text:
    "用 codereview skill 帮我评审 Phase 3 落地的 MsgActions / Cursor / Thinking 三个新原子,关注 CONV-04 永显约束与 W-05 token 标签格式。",
  skills: [
    {
      name: "codereview",
      label: "Code Review",
      tone: "cool",
    },
  ],
};

// ─── Atom fixtures (passed straight to atom components) ───────────────────────

export const ATOM_MSG_ACTIONS_FIXTURE = {
  side: "assist" as const,
  // formatTokens(2412) === "2.4k" 由 MsgActions 内部完成,这里给已格式化字符串
  tokens: "2.4k",
};

export const ATOM_CURSOR_FIXTURE = {
  precedingText: "正在生成的文本",
};

export const ATOM_THINKING_FIXTURE = {
  summary: "思考 Phase 3 验收路径",
  durationMs: 1234,
  body:
    "拆解 D-04 严格 4 atom + 6 scene = 10 PNG。\n" +
    "atom-thinking 同图覆盖 open/closed 双态:左半 chev 不旋转 + body display:none,右半 chev 90° + body 可见。\n" +
    "dashed hairline 在两半之间是验收关键。",
};

export const ATOM_MSG_USER_BUBBLE_FIXTURE: UserBubbleSceneFixture = {
  text:
    "用 codereview skill 审查 Phase 3 三个新原子;chip 应在 bubble 内部,不能浮在 bubble 外。",
  skills: [
    {
      name: "codereview",
      label: "Code Review",
      tone: "cool",
    },
  ],
};

// ─── State enumeration ────────────────────────────────────────────────────────

/** Atom-tier fidelity states (handled in App.tsx, bypass PageConv). */
export type AtomFidelityState =
  | "msg-actions"
  | "cursor"
  | "thinking"
  | "user-bubble";

/** Scene-tier fidelity states (rendered inside MsgCol with full turn shell). */
export type SceneFidelityState =
  | "running-turn"
  | "done-turn"
  | "user-turn-with-skill"
  | "streaming-cursor"
  | "thinking-open"
  | "multi-step-plan";

export const ATOM_FIDELITY_STATES: ReadonlyArray<AtomFidelityState> = [
  "msg-actions",
  "cursor",
  "thinking",
  "user-bubble",
];

export const SCENE_FIDELITY_STATES: ReadonlyArray<SceneFidelityState> = [
  "running-turn",
  "done-turn",
  "user-turn-with-skill",
  "streaming-cursor",
  "thinking-open",
  "multi-step-plan",
];

export function isAtomFidelityState(s: string | null): s is AtomFidelityState {
  return s !== null && (ATOM_FIDELITY_STATES as ReadonlyArray<string>).includes(s);
}

export function isSceneFidelityState(s: string | null): s is SceneFidelityState {
  return s !== null && (SCENE_FIDELITY_STATES as ReadonlyArray<string>).includes(s);
}
