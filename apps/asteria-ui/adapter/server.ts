/**
 * Asteria /v1 adapter (rich-event chat slice).
 *
 * Bridges the vulture frontend's `/v1` REST+SSE contract to the
 * openclaw/Asteria gateway's WebSocket `agent` method — the richest agent
 * event stream (text, reasoning/thinking, tool lifecycle, lifecycle).
 *
 * Implements just enough for "send one message → stream a rich reply":
 *   - GET  /v1/profile, /v1/agents            (bootstrap so the UI loads)
 *   - POST /v1/conversations                  (create; echoes client id)
 *   - POST /v1/workflows                      (start a run → { runId })
 *   - GET  /v1/workflows/:id/events  (SSE)     (translate the WS agent stream)
 *   - permissive empty stubs for other /v1 GETs so the shell renders
 *
 * Upstream: WS connect (caps:["tool-events"]) → `agent` method → translate the
 * streamed `agent` events into the frontend's internal RunEvent frames
 * (text.delta / reasoning.delta / tool.planned|started|completed|failed /
 * run.started|completed|failed). Rich `parts[]` are persisted on the assistant
 * Message so the cards survive the post-run /messages refetch.
 *
 * Run:  ASTERIA_GATEWAY_URL=... ASTERIA_GATEWAY_TOKEN=... bun adapter/server.ts
 */

import { GatewayWs } from "./gateway-ws";
import { RunTranslator, type MessagePart, type OutFrame } from "./translate";

const ADAPTER_PORT = Number(process.env.ADAPTER_PORT ?? 5180);
const GATEWAY_URL = (process.env.ASTERIA_GATEWAY_URL ?? "http://127.0.0.1:18900").replace(/\/+$/, "");
const GATEWAY_TOKEN = process.env.ASTERIA_GATEWAY_TOKEN ?? "";
const DEFAULT_AGENT_ID = process.env.ASTERIA_AGENT_ID ?? "main";

// Derive the WS control-plane URL from the gateway HTTP URL (same host/port,
// root path). The gateway upgrades WS on any non-canvas path.
const GATEWAY_WS_URL = GATEWAY_URL.replace(/^http(s?):\/\//, "ws$1://");

// One long-lived authenticated WS connection, shared across runs. Initiating
// the `agent` run over THIS connection (which advertised tool-events) is what
// registers it as a tool-event recipient for the run.
const gateway = new GatewayWs({
  url: GATEWAY_WS_URL,
  token: GATEWAY_TOKEN,
  instanceId: crypto.randomUUID(),
});

type RunRecord = { input: string; conversationId: string; agentId: string };
const runs = new Map<string, RunRecord>();

// In-memory message history per conversation. The frontend refetches
// GET /v1/conversations/:id/messages when a run reaches "done" to make the
// {user, assistant} pair durable (PageConv reconcile) — without this the
// streamed reply never sticks in the UI.
type StoredMessage = Record<string, unknown>;
const convMessages = new Map<string, StoredMessage[]>();
function pushMessage(conversationId: string, msg: StoredMessage): void {
  const list = convMessages.get(conversationId) ?? [];
  convMessages.set(conversationId, [...list, msg]);
}
function textMessage(conversationId: string, runId: string, role: "user" | "assistant", text: string, id = uid("msg")): StoredMessage {
  const base: StoredMessage = {
    id,
    conversationId,
    role,
    content: text,
    runId,
    createdAt: nowIso(),
    attachments: [],
  };
  // MessagePartDto text requires min length 1 (strict zod on the /messages
  // refetch); omit parts entirely for an empty body.
  return text ? { ...base, parts: [{ type: "text", text }] } : base;
}

/** Assistant message carrying rich parts (reasoning + tool-call) for history. */
function assistantMessage(
  conversationId: string,
  runId: string,
  text: string,
  parts: MessagePart[],
  id: string,
  runDurationMs?: number,
): StoredMessage {
  return {
    id,
    conversationId,
    role: "assistant",
    content: text,
    runId,
    createdAt: nowIso(),
    attachments: [],
    ...(parts.length > 0 ? { parts } : {}),
    ...(typeof runDurationMs === "number" && runDurationMs > 0 ? { runDurationMs } : {}),
  };
}

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
  "Access-Control-Allow-Headers":
    "Authorization,Content-Type,X-Request-Id,Idempotency-Key,Last-Event-ID,Accept",
};

const nowIso = () => new Date().toISOString();
const uid = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });
}

function conversationDto(id: string, agentId: string, title = "New conversation") {
  const ts = nowIso();
  return {
    id,
    agentId,
    title,
    permissionMode: "default",
    workingDirectory: null,
    modelRef: null,
    pinned: false,
    archived: false,
    createdAt: ts,
    updatedAt: ts,
  };
}

// In-memory conversation registry so a page reload (adapter stays up) restores
// the chat: the frontend keeps the conversation id in the URL hash (#conv?c=<id>)
// and refetches GET /v1/conversations/:id + /messages on load; the History page
// lists GET /v1/conversations. Survives reloads, not adapter restarts.
type ConvRecord = ReturnType<typeof conversationDto>;
const conversations = new Map<string, ConvRecord>();
const DEFAULT_TITLE = "New conversation";

/** Create or update a conversation; sets the title from the first message. */
function upsertConversation(id: string, agentId: string, title?: string): ConvRecord {
  const existing = conversations.get(id);
  if (existing) {
    const next: ConvRecord = {
      ...existing,
      agentId: agentId || existing.agentId,
      updatedAt: nowIso(),
      // Only adopt a derived title while the conversation is still untitled.
      title: title && (!existing.title || existing.title === DEFAULT_TITLE) ? title : existing.title,
    };
    conversations.set(id, next);
    return next;
  }
  const created = conversationDto(id, agentId, title || DEFAULT_TITLE);
  conversations.set(id, created);
  return created;
}

/** Rough word count: CJK chars + whitespace-delimited tokens (cosmetic stat). */
function countWords(text: string): number {
  const cjk = text.match(/[一-鿿぀-ヿ]/g)?.length ?? 0;
  const nonCjk = text.replace(/[一-鿿぀-ヿ]/g, " ").trim().split(/\s+/).filter(Boolean).length;
  return cjk + nonCjk;
}

/** ConversationListItemDto = ConversationDto + aggregated {messageCount,wordCount,preview}. */
function conversationListItem(conv: ConvRecord) {
  const msgs = convMessages.get(conv.id) ?? [];
  let wordCount = 0;
  let preview = "";
  for (const m of msgs) {
    const content = typeof m.content === "string" ? m.content : "";
    if (content) {
      wordCount += countWords(content);
      preview = content; // last non-empty message wins
    }
  }
  return { ...conv, messageCount: msgs.length, wordCount, preview: preview.slice(0, 140) };
}

/** First line of the first user message, trimmed — a readable conversation title. */
function deriveTitle(input: string): string {
  const firstLine = input.split("\n").find((l) => l.trim().length > 0)?.trim() ?? input.trim();
  return firstLine.length > 48 ? `${firstLine.slice(0, 48)}…` : firstLine;
}

/** Translate one upstream WS `agent` run into the vulture SSE event stream. */
function workflowEventStream(runId: string): Response {
  const rec = runs.get(runId);
  const encoder = new TextEncoder();
  let seq = 0;
  const frame = (event: string, data: Record<string, unknown>): Uint8Array => {
    const s = seq++;
    const payload = JSON.stringify({ type: event, runId, seq: s, createdAt: nowIso(), ...data });
    return encoder.encode(`id: ${s}\nevent: ${event}\ndata: ${payload}\n\n`);
  };

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const close = () => {
        if (closed) {return;}
        closed = true;
        try {
          controller.close();
        } catch {
          // already closed
        }
        runs.delete(runId);
      };
      const enqueue = (event: string, data: Record<string, unknown>) => {
        if (closed) {return;}
        try {
          controller.enqueue(frame(event, data));
        } catch {
          // controller already closed
        }
      };
      const fail = (code: string, message: string) => {
        enqueue("run.failed", { error: { code, message } });
        close();
      };
      const emit = (frames: OutFrame[]) => {
        for (const f of frames) {
          const { type, ...rest } = f;
          enqueue(type, rest);
        }
      };

      if (!rec) {return fail("not_found", `unknown run ${runId}`);}

      const agentId = rec.agentId || DEFAULT_AGENT_ID;
      const translator = new RunTranslator(agentId, agentId);
      const ocRunId = uid("ocrun"); // doubles as the openclaw runId (idempotencyKey)
      const sessionKey = `asteria:${rec.conversationId || runId}`;
      const startedAt = Date.now();

      const finishDone = () => {
        const resultMessageId = uid("msg");
        const finalText = translator.replyText;
        emit([{ type: "run.completed", resultMessageId, finalText }]);
        // Persist rich parts so the cards survive the post-run history refetch.
        if (rec.conversationId) {
          pushMessage(
            rec.conversationId,
            assistantMessage(rec.conversationId, runId, finalText, translator.buildParts(), resultMessageId, Date.now() - startedAt),
          );
          // Bump updatedAt so History sorts this conversation to the top.
          upsertConversation(rec.conversationId, agentId);
        }
        close();
      };

      const off = gateway.onAgentEvent(ocRunId, (evt) => {
        if (closed) {return;}
        let result;
        try {
          result = translator.handle(evt);
        } catch (err) {
          off();
          return fail("translate_error", String(err).slice(0, 300));
        }
        emit(result.frames);
        if (result.terminal === "done") {
          off();
          finishDone();
        } else if (result.terminal === "error") {
          off();
          fail("agent_error", translator.getError() ?? "agent run failed");
        }
      });

      try {
        await gateway.startAgent({ message: rec.input, agentId, sessionKey, idempotencyKey: ocRunId });
      } catch (err) {
        off();
        return fail("gateway_unavailable", String(err instanceof Error ? err.message : err).slice(0, 300));
      }
    },
    cancel() {
      runs.delete(runId);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
      ...CORS,
    },
  });
}

async function handle(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const { pathname } = url;
  const method = req.method.toUpperCase();

  if (method === "OPTIONS") {return new Response(null, { status: 204, headers: CORS });}

  // ── Bootstrap ──────────────────────────────────────────────────────────
  if (method === "GET" && pathname === "/v1/profile") {
    return json({ id: "default", name: "Asteria", activeAgentId: DEFAULT_AGENT_ID });
  }
  if (method === "GET" && pathname === "/v1/agents") {
    return json({ items: [{ id: DEFAULT_AGENT_ID, name: "Asteria" }] });
  }
  // Model settings: the composer enables send iff some connection has an
  // authProfile with status "configured" (PageConv: hasConfiguredProvider).
  // The agent's own model (qwen) is what actually runs — no default to pick.
  if (method === "GET" && pathname === "/v1/model-settings") {
    return json({
      connections: [
        {
          id: "qwen",
          name: "Qwen",
          kind: "openai-compatible",
          baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
          models: [
            {
              id: "qwen3.6-plus",
              modelRef: "qwen/qwen3.6-plus",
              name: "Qwen3.6 Plus",
              reasoning: false,
              input: ["text"],
            },
          ],
          authProfiles: [
            { id: "qwen-key", connectionId: "qwen", mode: "api-key", label: "API Key", status: "configured" },
          ],
          authOrder: ["qwen-key"],
          enabled: true,
        },
      ],
    });
  }

  // ── Conversations ──────────────────────────────────────────────────────
  if (method === "POST" && pathname === "/v1/conversations") {
    const b = (await req.json().catch(() => ({}))) as {
      id?: string;
      agentId?: string;
      title?: string;
    };
    const id = b.id ?? uid("conv");
    return json(upsertConversation(id, b.agentId ?? DEFAULT_AGENT_ID, b.title));
  }
  const msgMatch = pathname.match(/^\/v1\/conversations\/([^/]+)\/messages$/);
  if (method === "GET" && msgMatch) {
    const cid = decodeURIComponent(msgMatch[1]);
    return json({ items: convMessages.get(cid) ?? [] });
  }
  // History list: newest first, with aggregated counts + preview.
  if (method === "GET" && pathname === "/v1/conversations") {
    const items = [...conversations.values()]
      .map(conversationListItem)
      .toSorted((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
    return json({ items });
  }
  // Single conversation metadata (must be a valid ConversationDto, not {items:[]}).
  // Fall back to a synthetic DTO so a reload of an unknown id still renders.
  const convMatch = pathname.match(/^\/v1\/conversations\/([^/]+)$/);
  if (method === "GET" && convMatch) {
    const cid = decodeURIComponent(convMatch[1]);
    return json(conversations.get(cid) ?? conversationDto(cid, DEFAULT_AGENT_ID));
  }

  // ── Workflows (chat) ───────────────────────────────────────────────────
  if (method === "POST" && pathname === "/v1/workflows") {
    const b = (await req.json().catch(() => ({}))) as {
      conversationId?: string;
      agentId?: string;
      input?: string;
    };
    const runId = uid("run");
    const conversationId = b.conversationId ?? "";
    const input = typeof b.input === "string" ? b.input : "";
    const agentId = b.agentId ?? DEFAULT_AGENT_ID;
    runs.set(runId, { input, conversationId, agentId });
    if (conversationId) {
      // Register/refresh the conversation (title from the first message) so it
      // lists in History and survives a reload.
      upsertConversation(conversationId, agentId, input ? deriveTitle(input) : undefined);
      pushMessage(conversationId, textMessage(conversationId, runId, "user", input));
    }
    const ts = nowIso();
    return json({
      runId,
      conversationId: b.conversationId ?? "",
      agentId: b.agentId ?? DEFAULT_AGENT_ID,
      status: "running",
      tier: "direct",
      createdAt: ts,
      updatedAt: ts,
    });
  }
  const evMatch = pathname.match(/^\/v1\/workflows\/([^/]+)\/events$/);
  if (method === "GET" && evMatch) {
    return workflowEventStream(decodeURIComponent(evMatch[1]));
  }

  // Browser readiness: report "ready" so the SetupGate banner ("正在设置环境…")
  // dismisses and the ~1/s poll stops (SetupGate.tsx returns null on state
  // "ready"). Asteria does not provision Chrome-for-Testing; this surface is
  // cosmetic and gates nothing else.
  if (method === "GET" && pathname === "/v1/browser/readiness") {
    return json({ ready: true, state: "ready" });
  }

  // ── Permissive stubs so the shell renders (skills/memory/browser/...) ────
  if (method === "GET" && pathname.startsWith("/v1/")) {
    return json({ items: [] });
  }

  return json({ error: { code: "not_implemented", message: `${method} ${pathname}` } }, 404);
}

const server = Bun.serve({
  port: ADAPTER_PORT,
  hostname: "127.0.0.1",
  idleTimeout: 0, // keep SSE connections open
  fetch: handle,
});

console.log(
  `[asteria-adapter] :${server.port} → upstream ${GATEWAY_URL} (agent=${DEFAULT_AGENT_ID}, token=${GATEWAY_TOKEN ? "set" : "MISSING"})`,
);
