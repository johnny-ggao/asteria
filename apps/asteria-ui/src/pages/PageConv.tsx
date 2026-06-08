/**
 * PageConv — Conversation page (S1 skeleton → S4a file explorer → S4b file preview).
 *
 * Implements the layout skeleton ported from .design-handoff/project/shared/pages-conv.jsx.
 * All messages are LEFT-ALIGNED (chat6 hard rule):
 *   - .msg-row.is-user  gets align-items: flex-start via structure.css
 *     (conv-extra-4.css cascade override: overrides pages.css flex-end)
 *   - .msg-row.is-assist is already flex-start
 *   - Head order: [avatar] name — same direction for user and assistant
 *
 * S4a: replaced right-rail placeholder with FileExplorer drawer.
 *      Added ?fidelity=file-explorer-open hook (opens rail with vulture-app).
 *
 * S4b: wired handleOpenFile → FilePreview modal.
 *      Added ?fidelity=file-preview-open hook (opens preview with 00-base.css).
 *      FilePreview uses position:fixed which covers the full 1280×800 canvas
 *      (sidebar included) — matches baseline where the prototype renders in a
 *      full-viewport browser window.  No PortalHost needed (fixed is relative
 *      to the viewport / app canvas, not to any overflow:hidden ancestor).
 *
 * S10c: data source swapped to useConversationRun() for real runtime.
 *       ?fidelity=* branches retain mock-parts so the harness 8-state capture
 *       renders deterministically without a gateway. View JSX/CSS unchanged.
 *       Composer send() wiring deferred to S11 (Composer needs onSend prop).
 */

import { useState, useCallback, useEffect, useMemo } from "react";
import { FileExplorer } from "../conv/files/FileExplorer";
import { FilePreview } from "../conv/files/FilePreview";
import type { FileNodeData, FileContent } from "../conv/files/types";
import { ConvLayout } from "../conv/ConvLayout";
import { ContextPanel } from "../conv/ContextPanel";
import { MsgCol } from "../conv/turn/MsgCol";
import { MsgUserBubble } from "../conv/turn/MsgUserBubble";
import { MsgTurn } from "../conv/turn/MsgTurn";
import { EmptyState } from "../conv/atoms/EmptyState";
import { WarnContextState } from "../conv/atoms/WarnContextState";
import { ErrorState } from "../conv/atoms/ErrorState";
import { Composer, DEMO_RECENT_PROJECTS } from "../conv/composer/Composer";
import { ConvTopbarActions } from "../conv/ConvTopbarActions";
import { useTitlebarToolbarActions } from "../shell/TitlebarToolbar";
import {
  FIDELITY_MODEL_PROVIDERS,
  FIDELITY_SELECTED_MODEL_ID,
} from "../fidelity/composer-fidelity-fixtures";
import type { PlanStep } from "../conv/turn/types";
import type { NavId } from "../shell/Sidebar";
import { useConversationRun } from "../conv/runtime/useConversationRun";
import { useActiveSkillPin } from "../conv/runtime/useActiveSkillPin";
import { modelSettingsApi } from "../api/modelSettings";
import { memoryApi } from "../api/memory";
import { NoModelGuidanceState } from "../conv/atoms/NoModelGuidanceState";
import { useConversationMessages } from "../conv/runtime/useConversationMessages";
import { useApiClient, useBootstrap } from "../runtime/RuntimeProvider";
import { conversationsApi } from "../api/conversations";
import type { ConversationPermissionMode } from "@vulture/protocol/src/v1/conversation";
import { skillsApi } from "../api/skills";
import { describeMemoryCommand, parseMemoryCommand } from "../conv/runtime/memoryCommands";
import type { AttachedChipData } from "../conv/composer/Composer";
import { SkillChip, type SkillChipData } from "../conv/composer/SkillChip";

function skillChipsFromAttachments(
  chips: AttachedChipData[],
  catalog: SkillChipData[],
): SkillChipData[] {
  return chips
    .filter((a) => a.kind === "skill")
    .map((a) => {
      const name = a.name.replace(/^\//, "");
      const meta = catalog.find((s) => s.name === name);
      return { name, label: meta?.label, tone: meta?.tone };
    });
}

function skillChipFromName(name: string, catalog: SkillChipData[]): SkillChipData {
  const meta = catalog.find((s) => s.name === name);
  return { name, label: meta?.label, tone: meta?.tone };
}

/**
 * Compute the workspace lock flag (Phase 8 D-17 精化版).
 *
 * Two cases lock the workspace picker:
 *   1. Loading an existing conversation (initialConversationId !== null)
 *      that is ready and already has a workingDirectory — historical
 *      conversations are immutable (D-16).
 *   2. Any conversation where the user has already sent at least one
 *      message (hasMessages === true) — workspace pinning happens at
 *      first turn (D-04).
 *
 * The `initialConversationId !== null` guard prevents the unintended
 * behavior where a brand-new conversation that just picked a directory
 * locks before the user has actually sent anything. D-04 explicitly
 * wants "选定 directory but not yet sent" to remain editable.
 *
 * Exported separately so the boolean expression can be unit-tested
 * without spinning up RuntimeProvider / apiClient / SSE fixtures.
 */
export function computeLockedWorkingDirectory(args: {
  conversationReady: boolean;
  workingDirectory: string | null;
  initialConversationId: string | null;
  hasMessages: boolean;
}): boolean {
  const loadedExistingWithDir =
    args.conversationReady &&
    args.workingDirectory !== null &&
    args.initialConversationId !== null;
  return loadedExistingWithDir || args.hasMessages;
}

// ── Demo conversation data ────────────────────────────────────────────────────

const DONE_PLAN: PlanStep[] = [
  {
    kind: "tool",
    label: "读取设计文件",
    state: "done",
    duration: "0.4s",
    args: '{ "path": ".design-handoff/project/shared/turn-block.jsx" }',
    result: "// PlanStep / StepDetail source\nfunction PlanStep(...",
  },
  {
    kind: "think",
    label: "分析 token 层级",
    state: "done",
    duration: "2.1s",
    detail: "三层级联架构：tokens.css → tokens-tight.css → tokens-macos.css。最终值由 tokens-macos.css 锁定，brand orange = oklch(0.74 0.16 60)。",
  },
  {
    kind: "websearch",
    label: "联网搜索",
    state: "done",
    duration: "0.6s",
    query: "oklch color space CSS browser support 2024",
    results: [
      { title: "OKLCH in CSS: why we moved from RGB and HSL", host: "evilmartians.com", fav: "oklch(0.55 0.18 285)" },
      { title: "Can I use OKLCH", host: "caniuse.com", fav: "oklch(0.55 0.18 220)" },
    ],
  },
  {
    kind: "parallel",
    label: "并行读取",
    state: "done",
    duration: "0.3s",
    tools: [
      { name: "readFile", arg: "conv-extra-4.css", latency: "0.3s" },
      { name: "readFile", arg: "tokens-macos.css", latency: "0.2s" },
    ],
  },
  {
    kind: "retry",
    label: "重试",
    state: "done",
    duration: "1.8s",
    attempts: [
      { status: "fail", reason: "tsc 编译错误：类型不兼容", dt: "0.8s" },
      { status: "ok", reason: "修复类型注解后通过", dt: "0.6s" },
    ],
  },
  {
    kind: "todo",
    label: "任务清单",
    state: "done",
    duration: "0.1s",
    items: [
      { state: "done", text: "读取设计源文件" },
      { state: "done", text: "分析 CSS 级联" },
      { state: "done", text: "生成 tokens.css" },
    ],
  },
  {
    kind: "subagent",
    label: "子智能体",
    state: "done",
    duration: "4.2s",
    agent: "verifier",
    task: "验证 tokens.css 与设计稿的 pixel-fidelity",
    status: "done",
  },
  {
    kind: "edit",
    label: "生成 tokens.css",
    target: "src/styles/tokens.css",
    state: "done",
    duration: "1.2s",
    args: "// 写入 flattened token layer",
    result: ":root {\n  --brand: oklch(0.74 0.16 60);\n  --text-1: oklch(0.13 0.005 285);\n  /* ... */\n}",
  },
  {
    kind: "approval",
    label: "等待确认",
    state: "done",
    duration: "0.0s",
    args: "bun run fidelity:compare --threshold 0.8",
  },
];

const RUNNING_PLAN: PlanStep[] = [
  {
    kind: "think",
    label: "梳理 RunTimelinePanel 的滚动容器结构",
    state: "done",
    duration: "1.8s",
  },
  {
    kind: "tool",
    label: "read_file",
    target: "RunTimelinePanel.tsx",
    state: "done",
    duration: "160ms",
    note: "L 1-120",
    args: '{ "path": "RunTimelinePanel.tsx", "start": 1, "end": 120 }',
    result: "// RunTimelinePanel source...",
  },
  {
    kind: "edit",
    label: "edit_file",
    target: "RunTimelinePanel.tsx",
    state: "done",
    duration: "240ms",
    note: "+8 -2",
    args: "// patch scroll container",
    result: "+8 -2 lines",
  },
  {
    kind: "subagent",
    label: "子智能体",
    target: "verifier",
    state: "running",
    agent: "verifier",
    task: "验证滚动容器结构是否符合设计规范",
    status: "running",
  },
  {
    kind: "tool",
    label: "shell",
    target: "pnpm test:visual",
    state: "pending",
    note: "等待前项通过后运行",
  },
];

const DEMO_TURNS = [
  {
    id: "t1",
    side: "user" as const,
    userText: "帮我梳理 Vulture 的设计语言，整理出完整的 token 体系和组件规范。",
  },
  {
    id: "t2",
    side: "assist" as const,
    plan: DONE_PLAN,
    replyText:
      "好的，我来分析 Vulture 的设计语言体系。设计稿采用了三层 CSS 级联架构：基础 token 层 → 密度/accent 变体层 → macOS 覆盖层，最终在 `tokens-macos.css` 中锁定最终视觉值。",
    status: "done" as const,
    duration: "42s",
  },
  {
    id: "t3",
    side: "user" as const,
    userText: "侧边栏的玻璃态效果是怎么实现的？需要哪些 token？",
  },
  {
    id: "t4",
    side: "assist" as const,
    plan: [] as PlanStep[],
    replyText:
      "侧边栏玻璃态通过 `backdrop-filter: blur(20px) saturate(180%)` + 半透明背景实现。关键 token：`--sidebar-bg`（`oklch(0.97 0.008 80 / 0.78)`）、`--sidebar-border`（`var(--border)`）。锁定 `data-sidebar=glass` 时，这些 token 由 `tokens-tight.css` 注入并由 `tokens-macos.css` 最终覆盖。",
    status: "done" as const,
  },
];

// Running-plan demo: same turns but t2 is running
const RUNNING_TURNS = DEMO_TURNS.map((t) => {
  if (t.id === "t2") {
    return {
      ...t,
      plan: RUNNING_PLAN,
      replyText: "",
      status: "running" as const,
      duration: undefined,
    };
  }
  return t;
});

// ── Fidelity dev hook ─────────────────────────────────────────────────────────
// ?fidelity=running-plan  → drives t2 into running status for harness capture
// ?fidelity=empty         → conv empty state (agent picker + hero)
// ?fidelity=warn          → conv with context-full warn banner at end
// ?fidelity=error         → conv with error block in stream
// ?fidelity=default       → normal done state (also the default)
//
// This hook is dev-only and has zero production side-effect: the query param
// is never set in the production build URL. The harness appends it when
// capturing conv:*.

type FidelityParam =
  | "running-plan"
  | "empty"
  | "warn"
  | "error"
  | "default"
  | "file-explorer-open"
  | "file-preview-open"
  | "conv-drawer-open"
  | "conv-preview-modal-open"
  | "composer-normal"
  | "composer-shrunk"
  | "composer-empty-no-prompts"
  | null;

function getFidelityParam(): FidelityParam {
  if (typeof window !== "undefined") {
    const raw = new URLSearchParams(window.location.search).get("fidelity");
    // Plan 05-13 Gap 5: scene fidelity `composer-empty-no-prompts` is an
    // alias for `empty` so the existing empty-state branch (L909) renders
    // unchanged while keeping the harness scene name distinct for capture.
    if (raw === "composer-empty-no-prompts") {return "empty";}
    return (raw as FidelityParam) ?? null;
  }
  return null;
}

function getFidelityTurns() {
  const param = getFidelityParam();
  if (param === "running-plan") {return RUNNING_TURNS;}
  // empty/warn/error: still use DEMO_TURNS as base (state overlays rendered separately)
  return DEMO_TURNS;
}

// ── PageConv ─────────────────────────────────────────────────────────────────

interface PageConvProps {
  onNav: (id: NavId | "settings") => void;
  /** When opening an existing conversation (e.g. from history), seed this id so
   *  history loads instead of starting a fresh client-generated conversation.
   *  App.tsx keys PageConv by this value, so a different id remounts the page. */
  conversationId?: string | null;
  initialAgentId?: string | null;
}

export function PageConv({
  onNav,
  conversationId: initialConversationId = null,
  initialAgentId = null,
}: PageConvProps) {
  const fidelity = getFidelityParam();

  // Real runtime — apiClient + bootstrap agents from RuntimeProvider context.
  // Null when running without gateway (fidelity harness, dev without backend).
  const apiClient = useApiClient();
  const { agents, bootstrapped, profile, error: runtimeError, bootstrapLoading, refreshBootstrap } = useBootstrap();
  // Defense-in-depth: never let a non-array `agents` (shape drift) crash render
  // and white-screen the whole app (there is no error boundary above PageConv).
  const agentList = Array.isArray(agents) ? agents : [];

  // Selected agent state — defaults to first available agent from bootstrap.
  // OQ-A=A1: selecting a different agent clears conversationId, triggering re-create.
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(initialAgentId);
  const agentId = selectedAgentId ?? agentList[0]?.id ?? null;
  const selectedAgent = useMemo(
    () => (agentId ? agentList.find((a) => a.id === agentId) ?? null : null),
    [agentList, agentId],
  );

  // Real conversation id — seeded from the prop when opening an existing
  // conversation (history). For new conversations, a client id is minted by the
  // lazy-create effect below but NOT persisted until the first message is sent
  // (ensureServerConversationCreated). Downstream hooks (useActiveSkillPin /
  // useConversationMessages) tolerate 404 for the not-yet-persisted id.
  const [conversationId, setConversationId] = useState<string | null>(() => {
    if (fidelity !== null) {return null;}
    return initialConversationId ?? null;
  });
  const [isCreatedOnServer, setIsCreatedOnServer] = useState(initialConversationId !== null);
  // conversationReady is FALSE until either (a) initialConversationId is set
  // (history mode), or (b) eager create succeeds for a new conversation.
  const [conversationReady, setConversationReady] = useState(
    initialConversationId !== null && fidelity === null,
  );

  // Phase 8 — conversation working directory (D-15). Initial null; updated
  // either by user selection (handlePickWorkspace) or by the history-load
  // effect below (D-16). The value is also sent inside the eager-create
  // body and synced via PATCH /v1/conversations/{id} when the user changes
  // it after eager create but before the first message.
  const [workingDirectory, setWorkingDirectory] = useState<string | null>(null);
  const [fileExplorerMode, setFileExplorerMode] = useState<"browse" | "select">("browse");
  const [permissionMode, setPermissionMode] = useState<ConversationPermissionMode>("default");
  const [selectedModelId, setSelectedModelId] = useState<string | null>(() => {
    const f = getFidelityParam();
    if (f === "composer-normal" || f === "composer-shrunk") {
      return FIDELITY_SELECTED_MODEL_ID;
    }
    return null;
  });
  // ADR-0008: null selectedModelId means "use agent default". The picker still
  // needs a concrete id for display, so fall back to the active agent's model.
  const effectiveModelId = selectedModelId ?? selectedAgent?.model ?? null;

  useEffect(() => {
    if (fidelity !== null) {
      setConversationId(null);
      setIsCreatedOnServer(false);
      setConversationReady(false);
      return;
    }
    if (initialConversationId) {
      setConversationId(initialConversationId);
      setIsCreatedOnServer(true);
      setConversationReady(true);
    }
    // Note: when initialConversationId is absent, we do NOT set conversationId
    // here. The eager-create effect below handles new-conversation lifecycle:
    // apiClient+agentId ready → POST /v1/conversations → set conversationId
    // from server response → set conversationReady=true to wake downstream hooks.
  }, [fidelity, initialConversationId]);

  // M-C: optimistic user turns shown immediately on send, cleared once the
  // server-persisted copy appears in refetched history (reconcile, Task 3 Step 4).
  const [optimisticUserTurns, setOptimisticUserTurns] = useState<
    { id: string; userText: string; skills?: SkillChipData[] }[]
  >([]);
  // Bumped when a run reaches a terminal state → drives useConversationMessages refetch.
  const [historyReloadKey, setHistoryReloadKey] = useState(0);
  const [isTransitionRefetching, setIsTransitionRefetching] = useState(false);
  const [attachments, setAttachments] = useState<AttachedChipData[]>([]);

  // W6-Plan-14-06: real model settings status (D-10 dual condition)
  const [noModelConfigured, setNoModelConfigured] = useState<boolean>(false);
  useEffect(() => {
    if (fidelity !== null || !apiClient || !bootstrapped) {return;}
    let cancelled = false;
    modelSettingsApi
      .get(apiClient)
      .then((res) => {
        if (!cancelled && res) {
          // ADR-0008: "configured" means at least one connection has a usable
          // credential. There is no global default model anymore — a run's model
          // is the conversation override or the agent's model.
          const hasConfiguredProvider = Array.isArray(res.connections) && res.connections.some((p) =>
            Array.isArray(p?.authProfiles) && p.authProfiles.some((a) => a?.status === "configured"),
          );
          setNoModelConfigured(!hasConfiguredProvider);
        }
      })
      .catch((e) => console.error("[PageConv] modelSettings load failed:", e));
    return () => {
      cancelled = true;
    };
  }, [fidelity, apiClient, bootstrapped]);

  // handleSelectAgent: OQ-A=A1 — switch agent = start new conversation with new agentId.
  // Clearing conversationId causes the create() effect to re-run with the new agentId.
  const handleSelectAgent = useCallback(
    (id: string) => {
      if (id === agentId) {return;}
      setSelectedAgentId(id);
      setConversationId(null);
      setSelectedModelId(null);
    },
    [agentId],
  );

  // Sync initialAgentId changes (e.g. from clicking "Chat" on an agent card).
  // Do not clear an existing conversationId when opening history (#conv?c=…).
  useEffect(() => {
    if (!initialAgentId) {return;}
    setSelectedAgentId(initialAgentId);
    if (!initialConversationId) {
      setConversationId(null);
    }
  }, [initialAgentId, initialConversationId]);

  // Opening an existing conversation: align agent picker with stored metadata.
  // Phase 8 D-16 — also seed workingDirectory from the persisted value so
  // the picker shows the right directory and computeLockedWorkingDirectory
  // can lock immediately (historical conv).
  useEffect(() => {
    if (fidelity !== null || !apiClient || !initialConversationId) {return;}
    let cancelled = false;
    conversationsApi
      .get(apiClient, initialConversationId)
      .then((conv) => {
        if (cancelled) {return;}
        if (conv.agentId) {
          setSelectedAgentId(conv.agentId);
        }
        setWorkingDirectory(conv.workingDirectory ?? null);
        setPermissionMode(conv.permissionMode ?? "default");
        // ADR-0008: seed the composer ModelPicker from the conversation's sticky
        // override so re-opening a chat shows (and keeps) its chosen model.
        setSelectedModelId(conv.modelRef ?? null);
      })
      .catch((e) => {
        console.error("[PageConv] conversation metadata load failed:", e);
      });
    return () => {
      cancelled = true;
    };
  }, [fidelity, apiClient, initialConversationId]);

  const ensureServerConversationCreated = useCallback(async (targetId: string) => {
    if (isCreatedOnServer || !apiClient || !agentId) {return;}
    try {
      // Thread the currently-picked workingDirectory into the create body so a
      // workspace chosen BEFORE the first message is persisted at lazy-create
      // time (backend D-19 falls back to default when null). Picks made AFTER
      // creation are reconciled via PATCH in handlePickWorkspace.
      await conversationsApi.create(apiClient, { agentId, id: targetId, workingDirectory });
      setIsCreatedOnServer(true);
      // Reflect the now-persisted conversation id in the URL hash so a full page
      // reload restores this chat. replaceState does NOT fire hashchange, so the
      // app router stays put mid-session (no remount); on reload getRouteFromHash
      // reads ?c=<id> and useConversationMessages refetches the history. Only runs
      // for lazily-created conversations (initialConversationId already in the URL).
      try {
        const desired = `#conv?c=${encodeURIComponent(targetId)}`;
        if (window.location.hash !== desired) {
          window.history.replaceState(window.history.state, "", desired);
        }
      } catch {
        // Non-browser / restricted history API: reload-restore is best-effort.
      }
      // ADR-0008: the create body has no modelRef slot, so a model picked BEFORE
      // the first send is persisted here (right after lazy-create) — otherwise the
      // first run would silently fall back to the agent's model.
      if (selectedModelId) {
        await conversationsApi
          .update(apiClient, targetId, { modelRef: selectedModelId })
          .catch((e) => {
            console.error("[PageConv] seed modelRef on create failed:", e);
          });
      }
    } catch (e) {
      console.error("[PageConv] lazy conversation creation failed:", e);
      throw e;
    }
  }, [isCreatedOnServer, apiClient, agentId, workingDirectory, selectedModelId]);

  const [createError, setCreateError] = useState<string | null>(null);
  const [memoryCommandNotice, setMemoryCommandNotice] = useState<string | null>(null);

  // Lazy-create lifecycle: a NEW conversation (no initialConversationId) gets a
  // client-generated id IMMEDIATELY but is NOT persisted to the server until the
  // user sends the first message — see ensureServerConversationCreated, called
  // from handleSend. This is the deliberate replacement for the old "eager
  // create" (POST on open), which produced a flood of ghost conversation rows
  // for sessions the user opened but never sent a message to.
  //
  // The id is minted synchronously (no network), so the prior eager-create race
  // machinery (WR-09 generation counter + GAP-5 AbortController) is no longer
  // needed: even if StrictMode double-mounts and mints two ids, neither is
  // persisted, so no orphan row can be created. conversationReady flips true
  // here so the composer is usable right away; downstream GETs
  // (messages / active-skill / metadata) already tolerate 404 for the
  // not-yet-persisted id (useConversationMessages 404→empty, useActiveSkillPin
  // catch→null), so exposing a client id before the POST is safe.
  useEffect(() => {
    if (fidelity !== null) {return;}
    if (initialConversationId) {return;}
    if (!agentId) {return;}                  // bind to an agent before minting an id
    if (conversationId !== null) {return;}   // already have one

    setConversationId(`conv-${crypto.randomUUID()}`);
    setIsCreatedOnServer(false);
    setConversationReady(true);
    setCreateError(null);
  }, [fidelity, initialConversationId, agentId, conversationId]);

  // Load real conversation message history on mount.
  // Hook is inert when conversationId is null (before create() resolves) or
  // when on the fidelity path (apiClient passed as null keeps hook idle).
  const history = useConversationMessages({
    apiClient: fidelity === null ? apiClient : null,
    conversationId,
    reloadKey: historyReloadKey,
  });

  // SSE consumer hook — owns live run state; view remains pure.
  // Hook is inert when apiClient/conversationId/agentId are null.
  const run = useConversationRun({
    apiClient,
    conversationId,
    agentId,
  });

  const activeSkillPin = useActiveSkillPin({
    apiClient: fidelity === null ? apiClient : null,
    conversationId,
    runEvents: run.events,
    enabled: fidelity === null && conversationReady && conversationId !== null,
  });

  // M-C: when a run terminates, refetch server history so the completed
  // {user, assistant} pair becomes durable. Reconcile clears optimistic
  // user turns whose text now appears in refetched history (dedup, no flicker).
  useEffect(() => {
    if (fidelity !== null) {return;}
    if (run.status !== "done") {return;}
    setIsTransitionRefetching(true);
    setHistoryReloadKey((k) => k + 1);
  }, [fidelity, run.status, run.runId]);

  useEffect(() => {
    if (!history.loading && isTransitionRefetching) {
      setIsTransitionRefetching(false);
    }
  }, [history.loading, isTransitionRefetching]);

  useEffect(() => {
    if (fidelity !== null) {return;}
    if (optimisticUserTurns.length === 0) {return;}
    const serverUserTexts = new Set(
      history.turns.filter((t) => t.side === "user").map((t) => t.userText),
    );
    setOptimisticUserTurns((prev) => {
      const next = prev.filter((o) => !serverUserTexts.has(o.userText));
      return next.length === prev.length ? prev : next;
    });
  }, [fidelity, history.turns, optimisticUserTurns.length]);

  // ── Skills (OQ-C: /技能 menu data from real /v1/skills) ────────────────────────
  const [skills, setSkills] = useState<SkillChipData[]>([]);
  useEffect(() => {
    if (fidelity !== null || !apiClient || !bootstrapped) {return;}
    let cancelled = false;
    skillsApi
      .list(apiClient, agentId ? { agentId } : undefined)
      .then((res) => {
        if (!cancelled && res && Array.isArray(res.items)) {
          setSkills(
            res.items.map((item) => ({
              name: item.name,
              label: item.description || undefined,
            })),
          );
        }
      })
      .catch((e) => console.error("[PageConv] skills load failed:", e));
    return () => {
      cancelled = true;
    };
  }, [fidelity, apiClient, agentId, bootstrapped]);

  const handleRemoveAttachment = useCallback((name: string) => {
    setAttachments((prev) => prev.filter((a) => a.name !== name));
  }, []);

  // Phase 8 — derived state for the workspace lock (D-17 精化版). Computed
  // here so handlePickWorkspace can read the current value and the Composer
  // call below can forward it as the locked prop.
  const hasMessages = history.turns.length > 0 || optimisticUserTurns.length > 0;
  const lockedWorkingDirectory = computeLockedWorkingDirectory({
    conversationReady,
    workingDirectory,
    initialConversationId,
    hasMessages,
  });

  // Phase 8 — handle a workspace pick from ProjectPickerButton (D-05).
  // Optimistically updates local state so the picker re-renders with the
  // new path immediately. If the conversation has already been eager-created
  // on the server AND is still mutable (locked === false), also issues a
  // PATCH /v1/conversations/{id} to sync. The PATCH is fire-and-forget;
  // failure only console.error's (intentionally without inlining the user
  // path — Phase 7 GAP-7 同类风险, T-08-08) and never rolls back the
  // optimistic state. The user can re-pick if needed; the next message
  // will re-attempt persistence via the same code path.
  const handlePickWorkspace = useCallback(
    (absPath: string) => {
      setWorkingDirectory(absPath);
      if (
        fidelity === null &&
        apiClient &&
        conversationId &&
        isCreatedOnServer &&
        !lockedWorkingDirectory
      ) {
        void conversationsApi.update(apiClient, conversationId, {
          workingDirectory: absPath,
        }).catch((e) => {
          console.error("[PageConv] update workingDirectory failed:", e);
        });
      }
    },
    [fidelity, apiClient, conversationId, isCreatedOnServer, lockedWorkingDirectory],
  );

  // ADR-0008 — pick a model for THIS conversation. Optimistically updates the
  // local picker state, then PATCHes the conversation's sticky modelRef (a bare
  // model id the backend resolves against the connection catalog). For a
  // not-yet-created conversation the pick is seeded at create time instead.
  const handleSelectModel = useCallback(
    (modelId: string) => {
      setSelectedModelId(modelId);
      if (fidelity === null && apiClient && conversationId && isCreatedOnServer) {
        void conversationsApi
          .update(apiClient, conversationId, { modelRef: modelId })
          .catch((e) => {
            console.error("[PageConv] update modelRef failed:", e);
          });
      }
    },
    [fidelity, apiClient, conversationId, isCreatedOnServer],
  );

  const handleAddSkill = useCallback(
    async (skill: SkillChipData) => {
      const chipName = `/${skill.name}`;
      setAttachments((prev) => {
        if (prev.some((a) => a.name === chipName)) {return prev;}
        return [...prev, { kind: "skill" as const, name: chipName }];
      });
      if (fidelity === null && apiClient && conversationId) {
        try {
          await ensureServerConversationCreated(conversationId);
          await activeSkillPin.setPin(skill.name);
        } catch (e) {
          console.error("[PageConv] Pin skill failed during lazy initialization", e);
        }
      }
    },
    [fidelity, apiClient, conversationId, ensureServerConversationCreated, activeSkillPin],
  );

  const handleSend = useCallback(
    async (text: string) => {
      // Invariant: Composer's `disabled` gate (wired below) should prevent this
      // branch from firing in the happy path. If we land here, something
      // bypassed the gate — log loudly and surface the error so the user is
      // not stuck staring at a "click but nothing happens" UI (regression
      // pattern documented in .planning/debug/send-no-response.md).
      if (!apiClient || !agentId || !conversationId) {
        console.error("[PageConv] handleSend blocked by missing prerequisite", {
          hasApiClient: Boolean(apiClient),
          agentId,
          conversationId,
          conversationReady,
          createError,
        });
        setCreateError((prev) =>
          prev ?? "无法发送:会话尚未就绪 (apiClient/agentId/conversationId 缺失)",
        );
        return;
      }
      try {
        await ensureServerConversationCreated(conversationId);
      } catch (e) {
        console.error("[PageConv] Send aborted due to lazy creation failure", e);
        setCreateError(e instanceof Error ? e.message : String(e));
        return;
      }
      const memoryCommand = parseMemoryCommand(text);
      if (memoryCommand) {
        if (!apiClient || !profile?.id) {
          setCreateError("记忆命令需要可用的用户资料。");
          return;
        }
        const confirmed =
          typeof window === "undefined"
            ? true
            : window.confirm(describeMemoryCommand(memoryCommand));
        if (!confirmed) {return;}
        try {
          if (memoryCommand.kind === "remember") {
            await memoryApi.create(apiClient, {
              scope: "user",
              key: memoryCommand.key,
              value: memoryCommand.value,
              userId: profile.id,
              source: "manual",
            });
            setMemoryCommandNotice(`已记住 ${memoryCommand.key}`);
          } else {
            const existing = await memoryApi.getByKey(apiClient, {
              scope: "user",
              key: memoryCommand.key,
              userId: profile.id,
            });
            await memoryApi.delete(apiClient, existing.id);
            setMemoryCommandNotice(`已删除记忆 ${memoryCommand.key}`);
          }
          setCreateError(null);
        } catch (e) {
          console.error("[PageConv] memory command failed", e);
          setCreateError(e instanceof Error ? e.message : "记忆命令执行失败");
        }
        return;
      }
      const skillAttachments = attachments.filter((a) => a.kind === "skill");
      for (const chip of skillAttachments) {
        const skillName = chip.name.replace(/^\//, "");
        try {
          await activeSkillPin.setPin(skillName);
        } catch {
          return;
        }
      }
      if (
        run.status === "connecting" ||
        run.status === "streaming" ||
        run.status === "reconnecting"
      ) {
        run.abort();
      }
      const sentSkills = skillChipsFromAttachments(skillAttachments, skills);
      setOptimisticUserTurns((prev) => [
        ...prev,
        {
          id: `optimistic-${Date.now()}-${prev.length}`,
          userText: text,
          skills: sentSkills.length > 0 ? sentSkills : undefined,
        },
      ]);
      setMemoryCommandNotice(null);
      run.send(text);
    },
    // WR-08: conversationReady / createError are referenced only inside the
    // diagnostic console.error payload and inside a setCreateError functional
    // updater (which receives prev and does not close over createError). They
    // are not control-flow inputs to the callback. Keeping them in deps would
    // re-create handleSend whenever createError changes, retriggering Composer
    // re-renders without behavior change. Trade: the diagnostic log may show a
    // one-frame-stale value of these two fields, acceptable because the load-
    // bearing diagnostic fields (hasApiClient/agentId/conversationId) are read
    // through fresh closure of *this* render's snapshot.
    [apiClient, agentId, conversationId, ensureServerConversationCreated, run, attachments, activeSkillPin, skills, profile],
  );

  const lastHistoricalUserTurnId = useMemo(() => {
    for (let i = history.turns.length - 1; i >= 0; i--) {
      const turn = history.turns[i];
      if (turn?.side === "user") {return turn.id;}
    }
    return null;
  }, [history.turns]);

  // file-explorer-open / conv-drawer-open / file-preview-open harness: open rail
  // with demoFixture tree (workingDirectory stays null → fidelity demo only).
  const isDrawerFidelity =
    fidelity === "file-explorer-open" || fidelity === "conv-drawer-open";
  const isPreviewFidelity =
    fidelity === "file-preview-open" || fidelity === "conv-preview-modal-open";
  const [railOpen, setRailOpen] = useState(isDrawerFidelity || isPreviewFidelity);
  // D-10: read-only /context 诊断面板 — single collapsible inspector keyed to the
  // active conversation. Closed by default; toggled from the topbar action bar.
  const [contextPanelOpen, setContextPanelOpen] = useState(false);
  const [project, setProject] = useState<string | null>(() => {
    const f = getFidelityParam();
    if (f === "composer-normal" || f === "composer-shrunk") {
      return "vulture-app";
    }
    return null;
  });

  // S4b: file preview modal state
  // file-preview-open → 00-base.css; conv-preview-modal-open → use-hover-scroll.ts
  const DEMO_PREVIEW_FILE_CSS: FileNodeData = { type: "file", name: "00-base.css", ext: "CSS" };
  const DEMO_PREVIEW_FILE_TS: FileNodeData = {
    type: "file",
    name: "use-hover-scroll.ts",
    ext: "TS",
  };
  const [previewFile, setPreviewFile] = useState<FileNodeData | null>(() => {
    if (fidelity === "conv-preview-modal-open") {return DEMO_PREVIEW_FILE_TS;}
    if (fidelity === "file-preview-open") {return DEMO_PREVIEW_FILE_CSS;}
    return null;
  });

  // fidelity branches use mock turns; non-fidelity (default) path uses real history.
  const fidelityTurns = getFidelityTurns();
  const supportsComposerAttachments =
    fidelity === null ||
    fidelity === "default" ||
    fidelity === "composer-normal" ||
    fidelity === "composer-shrunk";
  const memoryNotice = fidelity === null && memoryCommandNotice ? (
    <div className="conv-memory-notice meta-mono" role="status">
      {memoryCommandNotice}
    </div>
  ) : null;
  const hasAnyRealContent =
    history.turns.length > 0 ||
    optimisticUserTurns.length > 0 ||
    run.status !== "idle";
  const isRealEmptyConversation = fidelity === null && !history.loading && !hasAnyRealContent;
  const pageClassName = `conv-page${isRealEmptyConversation || fidelity === "empty" ? " is-empty-conv" : ""}`;

  function handleOpenFile(node: FileNodeData) {
    setPreviewFile(node);
  }

  const handleAttachFile = useCallback((file: FileNodeData, content?: FileContent) => {
    setAttachments((prev) => {
      if (prev.some((a) => a.kind === "file" && a.name === file.name)) {
        return prev;
      }
      return [
        ...prev,
        {
          kind: "file",
          ext: content?.ext || file.ext,
          name: file.name,
        },
      ];
    });
    setPreviewFile(null);
  }, []);

  const handleBrowseProject = useCallback(() => {
    setRailOpen(true);
    setFileExplorerMode("select");
  }, []);

  const toggleRail = useCallback(() => {
    setRailOpen((open) => !open);
  }, []);

  const toggleContextPanel = useCallback(() => {
    setContextPanelOpen((open) => !open);
  }, []);

  const convTopbarActions = useMemo(
    () => (
      <ConvTopbarActions
        onNav={onNav}
        railOpen={railOpen}
        onToggleRail={toggleRail}
        contextPanelOpen={contextPanelOpen}
        onToggleContext={toggleContextPanel}
      />
    ),
    [onNav, railOpen, toggleRail, contextPanelOpen, toggleContextPanel],
  );

  useTitlebarToolbarActions(fidelity === "empty" ? null : convTopbarActions);

  // ── empty state path ─────────────────────────────────────────────────────────
  if (fidelity === "empty") {
    return (
      <div className={pageClassName}>
        <div className="conv-topbar">
          <div className="conv-topbar-l" />
        </div>
        <div className="conv-stream" style={{ flex: "0 0 auto", minHeight: 0, overflowY: "visible" }}>
          <div className="conv-stream-inner">
            <EmptyState
              agents={[{ id: "research", name: "研发协作员", model: "claude-sonnet-4.5", avatar: "glasses" }]}
              selectedAgentId="research"
              onSelectAgent={() => {}}
            />
          </div>
        </div>
        <Composer
          project={project}
          onChangeProject={(id) => setProject(id)}
          recentProjects={DEMO_RECENT_PROJECTS}
          onSend={(text) => void handleSend(text)}
          workingDirectory={workingDirectory}
          lockedWorkingDirectory={lockedWorkingDirectory}
          onPickWorkspace={handlePickWorkspace}
        />
      </div>
    );
  }

  return (
    <div className={pageClassName}>
      {/* Topbar */}
      <div className="conv-topbar">
        <div className="conv-topbar-l">
          {fidelity !== null ? (
            /* fidelity path: static title (deterministic baseline) */
            <span className="conv-title">Vulture 设计语言梳理</span>
          ) : (
            <span className="conv-meta meta-mono">{history.title ?? "新会话"}</span>
          )}
          {fidelity === null && activeSkillPin.pinnedSkill && (
            <span
              className="conv-meta meta-mono"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                marginLeft: 8,
                padding: "2px 8px",
                borderRadius: 6,
                background: "var(--fill-2)",
              }}
            >
              <span>/{activeSkillPin.pinnedSkill}</span>
              <button
                type="button"
                className="btn-icon"
                style={{ width: 20, height: 20 }}
                title="清除固定技能"
                aria-label="清除固定技能"
                onClick={() => {
                  void activeSkillPin.clearPin();
                }}
              >
                ×
              </button>
            </span>
          )}
          {fidelity === null && activeSkillPin.pinError && (
            <span
              className="conv-meta meta-mono"
              style={{ color: "var(--danger)", marginLeft: 8 }}
              role="alert"
            >
              {activeSkillPin.pinError}
            </span>
          )}
        </div>
        <div className="conv-actions">{convTopbarActions}</div>
      </div>

      {/* Main conversation layout — FileExplorer drawer rendered inside */}
      <ConvLayout
        railOpen={railOpen}
        railSlot={
          railOpen ? (
            <FileExplorer
              onOpenFile={handleOpenFile}
              workingDirectory={workingDirectory}
              demoFixture={isDrawerFidelity || isPreviewFidelity}
              mode={fileExplorerMode}
              onSelectFileForAttach={(node) => {
                handleAttachFile(node);
                setFileExplorerMode("browse");
              }}
            />
          ) : null
        }
      >
        {fidelity === null && !apiClient && runtimeError && (
          <ErrorState
            kind="network"
            title="网关未连接"
            detail={runtimeError}
          />
        )}

        {/* error state: show error block before turns */}
        {fidelity === "error" && (
          <ErrorState
            kind="model"
            title="生成回复时出错"
            detail="服务暂时不可用，请稍后重试。"
          />
        )}

        {/* Turn rendering:
            - fidelity path: use mock turns (deterministic, no gateway required)
            - real path: show real conversation history from listMessages,
              or EmptyState when the conversation has no messages yet.
              Live run turn appended below historical turns when active. */}
        {fidelity !== null
          ? fidelityTurns.map((turn) => {
              if (turn.side === "user") {
                return (
                  <MsgCol key={turn.id} side="user">
                    <MsgUserBubble text={turn.userText ?? ""} />
                    <div className="msg-user-meta">刚刚 · 已发送 · 已读取上下文 4</div>
                  </MsgCol>
                );
              }
              // assistant turn (demo history)
              return (
                <MsgCol key={turn.id} side="assist">
                  <MsgTurn
                    plan={turn.plan ?? []}
                    replyText={turn.replyText ?? ""}
                    status={turn.status ?? "done"}
                    duration={turn.duration}
                    client={apiClient ?? undefined}
                  />
                </MsgCol>
              );
            })
            : (() => {
	               // Real path: show history turns or EmptyState
	               if (isRealEmptyConversation) {
	                return (
	                  <EmptyState
	                    key="empty-history"
	                    agents={agentList}
	                    selectedAgentId={agentId}
	                    onSelectAgent={handleSelectAgent}
	                    agentsLoading={bootstrapLoading}
	                    agentsError={runtimeError}
	                    onOpenAgentPicker={() => {
	                      if (!bootstrapped) {
	                        void refreshBootstrap();
	                      }
	                    }}
	                  />
	                );
	              }
              return (
                <>
                  {history.turns.map((turn) => {
                    if (turn.side === "user") {
                      const historySkills =
                        turn.id === lastHistoricalUserTurnId && activeSkillPin.pinnedSkill
                          ? [skillChipFromName(activeSkillPin.pinnedSkill, skills)]
                          : undefined;
                      return (
                        <MsgCol key={turn.id} side="user">
                          <MsgUserBubble
                            text={turn.userText ?? ""}
                            skills={historySkills}
                          />
                          <div className="msg-user-meta">刚刚 · 已发送 · 已读取上下文 4</div>
                        </MsgCol>
                      );
                    }
                    return (
                      <MsgCol key={turn.id} side="assist">
                        <MsgTurn
                          plan={turn.plan ?? []}
                          replyText={turn.replyText ?? ""}
                          status="done"
                          duration={turn.duration}
                          tokenTotal={turn.tokenTotal}
                          client={apiClient ?? undefined}
                        />
                      </MsgCol>
                    );
                  })}
                  {optimisticUserTurns.map((o) => (
                    <MsgCol key={o.id} side="user">
                      <MsgUserBubble text={o.userText} skills={o.skills} />
                      <div className="msg-user-meta">刚刚 · 已发送</div>
                    </MsgCol>
                  ))}
                </>
              );
            })()}

        {/* Live run turn — shown while a run is IN FLIGHT or while the post-completion
            history refetch is still in-flight (non-fidelity path).
            Staying visible during history.loading prevents the flash where run.status
            becomes "done" (gate closes) but the refetched historical turn hasn't arrived
            yet. Gate closes once history finishes loading (no-dup, OQ-M4). */}
        {!fidelity && run.status !== "idle" && (run.status !== "done" || history.loading || isTransitionRefetching) && (
          <MsgCol side="assist">
            {activeSkillPin.pinnedSkill && (
              <div className="msg-assist-skill-row" style={{ marginBottom: 6 }}>
                <SkillChip
                  name={activeSkillPin.pinnedSkill}
                  label={
                    skills.find((s) => s.name === activeSkillPin.pinnedSkill)?.label
                  }
                  tone="cool"
                />
              </div>
            )}
            <MsgTurn
              plan={run.turn.plan}
              replyText={run.turn.reply.text}
              status={run.turn.status}
              duration={run.turn.duration}
              client={apiClient ?? undefined}
              memoryKeys={run.turn.reply.memoryKeys}
              tokenTotal={run.turn.tokenTotal}
            />
          </MsgCol>
        )}

        {!fidelity && run.status === "error" && run.terminalReason !== "no-model" && (
          <ErrorState
            kind="model"
            title="生成回复时出错"
            detail="本轮执行未完成，请重试或查看后端日志。"
          />
        )}

        {/* no-model guidance state: show when run terminalReason is no-model or upfront checked noModelConfigured */}
        {(!fidelity && (run.terminalReason === "no-model" || noModelConfigured)) && (
          <NoModelGuidanceState onConfigure={() => onNav("settings?section=models" as any)} />
        )}

        {/* warn state: context-full banner at end of stream */}
        {fidelity === "warn" && <WarnContextState />}
      </ConvLayout>

      {/* Composer (S9) — workingDirectory shared with FileExplorer rail (S4a).
          Task 2: agent picker props wired (OQ-A=A1).
          Task 3: controlled attachments (OQ-B=B1).
          Task 4: skills from /v1/skills, stop button wired. */}
      <Composer
        project={project}
        onChangeProject={(id) => setProject(id)}
        recentProjects={DEMO_RECENT_PROJECTS}
        isRunning={run.status === "connecting" || run.status === "streaming" || run.status === "reconnecting"}
        onSend={(text) => void handleSend(text)}
        onStop={run.abort}
        agents={fidelity === null ? agentList : []}
        selectedAgentId={agentId}
        onSelectAgent={handleSelectAgent}
        attachments={supportsComposerAttachments ? attachments : []}
        onRemoveAttachment={handleRemoveAttachment}
        skills={fidelity === null ? skills : []}
        onAddSkill={handleAddSkill}
        noModel={fidelity === null ? noModelConfigured : false}
        disabled={
          fidelity === null && (!conversationReady || !agentId || createError !== null)
        }
        disabledReason={
          fidelity === null
            ? createError !== null
              ? `会话创建失败:${createError}`
              : !agentId
                ? "未选择智能体"
                : !conversationReady
                  ? "会话准备中…"
                  : null
            : null
        }
        workingDirectory={workingDirectory}
        lockedWorkingDirectory={lockedWorkingDirectory}
        onPickWorkspace={handlePickWorkspace}
        onBrowseProject={handleBrowseProject}
        permissionMode={permissionMode}
        onChangePermissionMode={setPermissionMode}
        conversationId={conversationId}
        selectedModelId={effectiveModelId}
        onSelectModel={handleSelectModel}
        onAttachFile={(node) => handleAttachFile(node)}
        forceShrunk={fidelity === "composer-shrunk"}
        fidelityModelProviders={
          fidelity === "composer-normal" || fidelity === "composer-shrunk"
            ? FIDELITY_MODEL_PROVIDERS
            : undefined
        }
      />
      {memoryNotice}

      {/* D-10: read-only /context 诊断面板 — single collapsible inspector keyed to
          the active conversation. The hook inside is inert when apiClient/
          conversationId is null, so this is safe on fidelity (no-gateway) paths. */}
      {contextPanelOpen && (
        <aside className="conv-context-inspector" aria-label="上下文诊断">
          <ContextPanel
            apiClient={fidelity === null ? apiClient : null}
            conversationId={fidelity === null ? conversationId : null}
          />
        </aside>
      )}

      {/* File preview modal (S4b) — position:fixed covers full canvas (sidebar included) */}
      <FilePreview
        file={previewFile}
        onClose={() => setPreviewFile(null)}
        onAttach={supportsComposerAttachments ? handleAttachFile : undefined}
      />
    </div>
  );
}
