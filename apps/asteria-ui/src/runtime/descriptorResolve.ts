import type { RuntimeBase } from "./apiClient";

export const VITE_DEFAULT_DEV_PORT = 5175;
export const DESCRIPTOR_RETRY_ATTEMPTS = 30;
export const DESCRIPTOR_RETRY_MAX_DELAY_MS = 10_000;
export const DEV_RUNTIME_JSON_PATH = "/__vulture/runtime.json";

export function detectTauriRuntime(): boolean {
  if (typeof window === "undefined") {return false;}
  return (
    "__TAURI_INTERNALS__" in window ||
    "__TAURI_IPC__" in window ||
    "__TAURI__" in window ||
    (typeof (window as unknown as { isTauri?: () => boolean }).isTauri === "function" &&
      (window as unknown as { isTauri: () => boolean }).isTauri())
  );
}

export function parseRuntimeBase(raw: unknown): RuntimeBase | null {
  if (!raw || typeof raw !== "object") {return null;}
  const candidate = raw as { gateway?: { port?: unknown }; token?: unknown };
  const port = candidate.gateway?.port;
  const token = candidate.token;
  if (typeof port !== "number" || !Number.isFinite(port) || port <= 0) {return null;}
  if (typeof token !== "string" || token.length === 0) {return null;}
  return {
    gateway: { port: Math.trunc(port) },
    token,
  };
}

export function runtimeBaseFromEnv(
  portStr: string | undefined,
  token: string | undefined,
  vitePort: number = VITE_DEFAULT_DEV_PORT,
): { data: RuntimeBase | null; error: string | null } {
  if (!portStr || !token) {
    return {
      data: null,
      error: "Missing VITE_VULTURE_GATEWAY_PORT or VITE_VULTURE_GATEWAY_TOKEN env variables",
    };
  }

  const port = parseInt(portStr, 10);
  if (Number.isNaN(port)) {
    return {
      data: null,
      error: "Invalid VITE_VULTURE_GATEWAY_PORT env variable (not a number)",
    };
  }

  if (port === vitePort) {
    return {
      data: null,
      error:
        `VITE_VULTURE_GATEWAY_PORT=${vitePort} 是 Vite dev 端口，不是 Python gateway。请运行 cargo tauri dev，或从 .dev-data/runtime.json 复制 gateway.port 到 .env.local`,
    };
  }

  return {
    data: { gateway: { port }, token },
    error: null,
  };
}

export async function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchDevRuntimeJson(
  fetchFn: typeof fetch = fetch,
): Promise<RuntimeBase | null> {
  try {
    const res = await fetchFn(DEV_RUNTIME_JSON_PATH, { cache: "no-store" });
    if (!res.ok) {return null;}
    return parseRuntimeBase(await res.json());
  } catch {
    return null;
  }
}

export async function invokeTauriRuntimeWithRetry(
  invokeFn: () => Promise<unknown>,
  opts?: { maxAttempts?: number },
): Promise<RuntimeBase> {
  const maxAttempts = opts?.maxAttempts ?? DESCRIPTOR_RETRY_ATTEMPTS;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const parsed = parseRuntimeBase(await invokeFn());
      if (parsed) {return parsed;}
      throw new Error("Invalid runtime info structure from Tauri");
    } catch (e) {
      lastError = e;
      if (attempt < maxAttempts - 1) {
        await delay(Math.min(1000 * 2 ** attempt, DESCRIPTOR_RETRY_MAX_DELAY_MS));
      }
    }
  }

  const msg = lastError instanceof Error ? lastError.message : String(lastError);
  throw new Error(`Tauri IPC error: ${msg}`);
}

export async function resolveBrowserDevDescriptor(
  fetchFn: typeof fetch = fetch,
  env: { port?: string; token?: string } = {},
): Promise<{ data: RuntimeBase | null; error: string | null }> {
  const fromJson = await fetchDevRuntimeJson(fetchFn);
  if (fromJson) {
    return { data: fromJson, error: null };
  }
  return runtimeBaseFromEnv(env.port, env.token);
}
