import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useRuntimeDescriptor, type RuntimeDescriptor } from "./useRuntimeDescriptor";
import type { RuntimeBase } from "./apiClient";
import {
  detectTauriRuntime,
  resolveBrowserDevDescriptor,
  invokeTauriRuntimeWithRetry,
  runtimeBaseFromEnv,
} from "./descriptorResolve";

export interface DescriptorSourceResult {
  data: RuntimeBase | RuntimeDescriptor | null;
  error: string | null;
}

export function useDevDescriptorSource(): DescriptorSourceResult {
  const [result, setResult] = useState<DescriptorSourceResult>(() =>
    runtimeBaseFromEnv(
      import.meta.env.VITE_VULTURE_GATEWAY_PORT,
      import.meta.env.VITE_VULTURE_GATEWAY_TOKEN,
    ),
  );

  return result;
}

export function useProdDescriptorSource(): DescriptorSourceResult {
  return useRuntimeDescriptor();
}

/**
 * useDescriptorSource — abstracts the gateway runtime info retrieval.
 * If running inside Tauri (webview), invokes Tauri "get_runtime_info" API.
 * If running in a standard browser (not in Tauri) in DEV mode, falls back to DEV env variables.
 */
export function useDescriptorSource(): DescriptorSourceResult {
  const [data, setData] = useState<RuntimeBase | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isTauri = detectTauriRuntime();

  useEffect(() => {
    let cancelled = false;

    async function resolveDescriptor(): Promise<void> {
      const shouldTryTauri = isTauri || !import.meta.env.DEV;

      try {
        if (shouldTryTauri) {
          const runtime = await invokeTauriRuntimeWithRetry(() => invoke("get_runtime_info"));
          if (cancelled) {return;}
          setData(runtime);
          setError(null);
          return;
        }

        const resolved = await resolveBrowserDevDescriptor(fetch, {
          port: import.meta.env.VITE_VULTURE_GATEWAY_PORT,
          token: import.meta.env.VITE_VULTURE_GATEWAY_TOKEN,
        });
        if (cancelled) {return;}
        setData(resolved.data);
        setError(resolved.error);
      } catch (e) {
        if (cancelled) {return;}
        setData(null);
        setError(e instanceof Error ? e.message : String(e));
      }
    }

    void resolveDescriptor();

    return () => {
      cancelled = true;
    };
  }, [isTauri]);

  return { data, error };
}
