import {
  AppErrorSchema,
  type AppError as ProtocolAppError,
} from "@vulture/protocol/src/v1/error";

export interface RuntimeBase {
  gateway: { port: number };
  token: string;
}

export interface ApiClientOptions {
  fetch?: typeof fetch;
  baseHost?: string;
}

export interface ApiError extends Error {
  code: ProtocolAppError["code"];
  status: number;
  details?: ProtocolAppError["details"];
}

/**
 * Per-request options accepted by mutation verbs (POST/PUT/PATCH/DELETE).
 * Currently only `signal` for AbortController integration (GAP-5 fix —
 * lets callers cancel in-flight requests on useEffect cleanup to prevent
 * server-side state leaks in React 18 StrictMode double-mount scenarios).
 */
export interface RequestOptions {
  signal?: AbortSignal;
}

export interface ApiClient {
  readonly base: string;
  readonly token: string;
  get<T>(path: string, opts?: RequestOptions): Promise<T>;
  post<T>(path: string, body: unknown, opts?: RequestOptions): Promise<T>;
  postForm<T>(path: string, form: FormData, opts?: RequestOptions): Promise<T>;
  put<T>(path: string, body: unknown, opts?: RequestOptions): Promise<T>;
  patch<T>(path: string, body: unknown, opts?: RequestOptions): Promise<T>;
  delete<T = void>(path: string, opts?: RequestOptions): Promise<T>;
}

function newId(): string {
  return crypto.randomUUID();
}

/**
 * createApiClient — gateway REST client with Bearer auth + idempotency.
 * Pattern copied from apps/desktop-ui/src/api/client.ts.
 * Port: 5175 (frontend dev server); gateway port comes from RuntimeDescriptor.
 */
export function createApiClient(rt: RuntimeBase, opts: ApiClientOptions = {}): ApiClient {
  const f = opts.fetch ?? fetch;
  const host = opts.baseHost ?? "127.0.0.1";
  const base = `http://${host}:${rt.gateway.port}`;

  async function request<T>(
    method: string,
    path: string,
    body?: unknown,
    opts?: RequestOptions,
  ): Promise<T> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${rt.token.trim()}`,
      "X-Request-Id": newId(),
    };
    const init: RequestInit = { method, headers };
    if (method === "POST" || method === "PATCH" || method === "PUT") {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(body ?? {});
    }
    if (method === "POST") {
      headers["Idempotency-Key"] = newId();
    }
    if (opts?.signal) {
      init.signal = opts.signal;
    }
    const res = await f(`${base}${path}`, init);
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw toApiError(errBody, {
        fallbackMessage: `${method} ${path} -> HTTP ${res.status}`,
        status: res.status,
      });
    }
    if (res.status === 204) {return undefined as unknown as T;}
    try {
      return (await res.json()) as T;
    } catch (cause) {
      console.error(`[apiClient] JSON parsing failed. URL: ${base}${path}, Status: ${res.status}`, cause);
      throw new Error(
        `Failed to parse JSON response from ${path}. Status: ${res.status}. Error: ${
          cause instanceof Error ? cause.message : String(cause)
        }`, { cause: cause }
      );
    }
  }

  async function requestForm<T>(path: string, form: FormData): Promise<T> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${rt.token.trim()}`,
      "X-Request-Id": newId(),
      "Idempotency-Key": newId(),
    };
    const res = await f(`${base}${path}`, {
      method: "POST",
      headers,
      body: form,
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw toApiError(errBody, {
        fallbackMessage: `POST ${path} -> HTTP ${res.status}`,
        status: res.status,
      });
    }
    try {
      return (await res.json()) as T;
    } catch (cause) {
      console.error(`[apiClient] Form JSON parsing failed. URL: ${base}${path}, Status: ${res.status}`, cause);
      throw new Error(
        `Failed to parse Form JSON response from ${path}. Status: ${res.status}. Error: ${
          cause instanceof Error ? cause.message : String(cause)
        }`, { cause: cause }
      );
    }
  }

  return {
    base,
    token: rt.token,
    get: <T>(path: string, opts?: RequestOptions) => request<T>("GET", path, undefined, opts),
    post: <T>(path: string, body: unknown, opts?: RequestOptions) =>
      request<T>("POST", path, body, opts),
    postForm: <T>(path: string, form: FormData, _opts?: RequestOptions) =>
      requestForm<T>(path, form),
    put: <T>(path: string, body: unknown, opts?: RequestOptions) =>
      request<T>("PUT", path, body, opts),
    patch: <T>(path: string, body: unknown, opts?: RequestOptions) =>
      request<T>("PATCH", path, body, opts),
    delete: <T = void>(path: string, opts?: RequestOptions) =>
      request<T>("DELETE", path, undefined, opts),
  };
}

function toApiError(
  body: unknown,
  opts: { fallbackMessage: string; status: number },
): ApiError {
  const parsed = AppErrorSchema.safeParse(body);
  if (parsed.success) {
    return Object.assign(new Error(parsed.data.message), {
      code: parsed.data.code,
      status: opts.status,
      details: parsed.data.details,
    });
  }

  const fallback = fallbackErrorBody(body, opts.fallbackMessage);
  return Object.assign(new Error(fallback.message), {
    code: "internal" as const,
    status: opts.status,
    details: fallback.details,
  });
}

function fallbackErrorBody(
  body: unknown,
  fallbackMessage: string,
): { message: string; details?: ProtocolAppError["details"] } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { message: fallbackMessage };
  }
  const record = body as Record<string, unknown>;
  const message =
    typeof record.message === "string" && record.message.length > 0
      ? record.message
      : fallbackMessage;
  const details = isRecord(record.details) ? record.details : undefined;
  return details ? { message, details } : { message };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
