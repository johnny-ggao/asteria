/**
 * Minimal openclaw gateway WebSocket client (self-contained, zero deps).
 *
 * Speaks just enough of the gateway control protocol (v3) to:
 *   - connect + authenticate (token auth) with the `tool-events` capability,
 *   - invoke the `agent` method,
 *   - receive the streamed `agent` events ({runId, seq, stream, ts, data}).
 *
 * Why hand-rolled (not `src/gateway/client.ts`): the adapter is a standalone
 * subtree (apps/asteria-ui) that must NOT import openclaw core, so the fork
 * stays rebase-friendly. Uses Bun's native WebSocket — no `ws` dependency.
 *
 * Ground truth (openclaw core, read-only):
 *   - connect handshake: src/gateway/protocol/schema/frames.ts (ConnectParamsSchema)
 *   - PROTOCOL_VERSION = 3: src/gateway/protocol/schema/protocol-schemas.ts
 *   - agent event envelope: src/infra/agent-events.ts (AgentEventPayload)
 *   - broadcast("agent", ...): src/gateway/server-chat.ts:558/584/587
 *   - tool events require caps:["tool-events"] + run initiated by this conn
 *     (registerToolEventRecipient): src/gateway/server-methods/agent.ts
 */

const PROTOCOL_VERSION = 3;

/** One streamed agent event, as broadcast by the gateway. */
export interface AgentEventPayload {
  runId: string;
  seq: number;
  stream: string; // "lifecycle" | "assistant" | "thinking" | "tool" | "error"
  ts: number;
  data: Record<string, unknown>;
  sessionKey?: string;
}

interface Frame {
  type?: string;
  id?: string;
  method?: string;
  params?: unknown;
  event?: string;
  ok?: boolean;
  payload?: unknown;
  error?: { code?: string; message?: string; details?: unknown };
}

type Pending = { resolve: (payload: unknown) => void; reject: (err: Error) => void };

export interface GatewayWsOptions {
  /** ws:// or wss:// URL of the gateway control plane (root path). */
  url: string;
  /** Shared gateway auth token (gateway.auth.mode=token). */
  token: string;
  instanceId: string;
}

const uuid = () => crypto.randomUUID();

export class GatewayWs {
  private readonly opts: GatewayWsOptions;
  private ws: WebSocket | null = null;
  private ready: Promise<void> | null = null;
  private pending = new Map<string, Pending>();
  private agentListeners = new Map<string, Set<(evt: AgentEventPayload) => void>>();
  private connectId: string | null = null;

  constructor(opts: GatewayWsOptions) {
    this.opts = opts;
  }

  /** Lazily connect + authenticate. Idempotent; re-dials after a drop. */
  ensureConnected(): Promise<void> {
    if (this.ready) {return this.ready;}
    this.ready = this.dial().catch((err) => {
      // Reset so the next call retries from scratch.
      this.ready = null;
      throw err;
    });
    return this.ready;
  }

  private dial(): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      let settled = false;
      const ws = new WebSocket(this.opts.url);
      this.ws = ws;
      const connectId = uuid();
      this.connectId = connectId;

      const fail = (err: Error) => {
        if (settled) {return;}
        settled = true;
        reject(err);
      };

      const sendConnect = () => {
        if (settled || ws.readyState !== WebSocket.OPEN) {return;}
        this.sendFrame({
          type: "req",
          id: connectId,
          method: "connect",
          params: {
            minProtocol: PROTOCOL_VERSION,
            maxProtocol: PROTOCOL_VERSION,
            client: {
              id: "gateway-client",
              displayName: "asteria-adapter",
              version: "0.0.0",
              platform: typeof process !== "undefined" ? process.platform : "unknown",
              mode: "ui",
              instanceId: this.opts.instanceId,
            },
            caps: ["tool-events"],
            scopes: ["operator.write", "operator.approvals"],
            role: "operator",
            auth: { token: this.opts.token },
          },
        });
      };

      // Resolve the connect handshake when hello-ok arrives.
      this.pending.set(connectId, {
        resolve: () => {
          if (settled) {return;}
          settled = true;
          resolve();
        },
        reject: fail,
      });

      ws.addEventListener("open", () => {
        // The server sends a `connect.challenge` event first; for token auth we
        // don't need the nonce, but waiting avoids racing the server. Fall back
        // to sending connect anyway if no challenge shows up promptly.
        setTimeout(() => sendConnect(), 250);
      });

      ws.addEventListener("message", (ev: MessageEvent) => {
        let frame: Frame;
        try {
          frame = JSON.parse(typeof ev.data === "string" ? ev.data : String(ev.data));
        } catch {
          return;
        }
        if (frame.type === "event" && frame.event === "connect.challenge") {
          sendConnect();
          return;
        }
        this.onFrame(frame);
      });

      ws.addEventListener("close", (ev: CloseEvent) => {
        this.onClose(new Error(`gateway ws closed (${ev.code}${ev.reason ? ` ${ev.reason}` : ""})`));
      });
      ws.addEventListener("error", () => {
        // `close` carries the actionable detail; surface a generic error here.
        this.onClose(new Error("gateway ws error"));
      });
    });
  }

  private onClose(err: Error): void {
    this.ready = null;
    this.ws = null;
    for (const [, p] of this.pending) {p.reject(err);}
    this.pending.clear();
    // Agent listeners are notified via a synthetic lifecycle error so in-flight
    // runs terminate instead of hanging.
    for (const [runId, set] of this.agentListeners) {
      for (const fn of set) {
        try {
          fn({ runId, seq: -1, stream: "lifecycle", ts: Date.now(), data: { phase: "error", error: err.message } });
        } catch {
          /* ignore */
        }
      }
    }
    this.agentListeners.clear();
  }

  private onFrame(frame: Frame): void {
    if (frame.type === "res" && frame.id) {
      const p = this.pending.get(frame.id);
      if (p) {
        this.pending.delete(frame.id);
        if (frame.ok) {p.resolve(frame.payload);}
        else {p.reject(new Error(frame.error?.message ?? frame.error?.code ?? "gateway request failed"));}
      }
      return;
    }
    if (frame.type === "event" && frame.event === "agent" && frame.payload) {
      const payload = frame.payload as AgentEventPayload;
      const set = this.agentListeners.get(payload.runId);
      if (set) {for (const fn of set) {
        try {
          fn(payload);
        } catch {
          /* ignore */
        }
      }}
    }
  }

  private sendFrame(frame: Frame): void {
    const ws = this.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN) {throw new Error("gateway ws not open");}
    ws.send(JSON.stringify(frame));
  }

  /** Send a request frame and resolve on its matching response. */
  private request(method: string, params: unknown, timeoutMs = 15_000): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const id = uuid();
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`gateway request '${method}' timed out`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (payload) => {
          clearTimeout(timer);
          resolve(payload);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });
      try {
        this.sendFrame({ type: "req", id, method, params });
      } catch (err) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }

  /** Subscribe to streamed `agent` events for a given runId. Returns unsubscribe. */
  onAgentEvent(runId: string, fn: (evt: AgentEventPayload) => void): () => void {
    let set = this.agentListeners.get(runId);
    if (!set) {
      set = new Set();
      this.agentListeners.set(runId, set);
    }
    set.add(fn);
    return () => {
      const s = this.agentListeners.get(runId);
      if (!s) {return;}
      s.delete(fn);
      if (s.size === 0) {this.agentListeners.delete(runId);}
    };
  }

  /**
   * Start an agent run. `idempotencyKey` doubles as the openclaw runId that all
   * subsequent `agent` events carry. Resolves on the accepted ack.
   */
  async startAgent(params: {
    message: string;
    agentId?: string;
    sessionKey?: string;
    idempotencyKey: string;
  }): Promise<void> {
    await this.ensureConnected();
    await this.request("agent", {
      message: params.message,
      ...(params.agentId ? { agentId: params.agentId } : {}),
      ...(params.sessionKey ? { sessionKey: params.sessionKey } : {}),
      idempotencyKey: params.idempotencyKey,
    });
  }
}
