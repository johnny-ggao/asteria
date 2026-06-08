import { useContext, useMemo, type ReactNode } from "react";
import { createApiClient, type ApiClient } from "./apiClient";
import { useGatewayBootstrap, type ProfileView, type Agent } from "./useGatewayBootstrap";
import { useDescriptorSource } from "./descriptorSource";
import { RuntimeContext, type RuntimeContextValue } from "./runtimeContext";

export type { RuntimeContextValue, ProfileView, Agent };

export interface RuntimeProviderProps {
  children: ReactNode;
}

/**
 * RuntimeProvider — wires useDescriptorSource → createApiClient → useGatewayBootstrap.
 * Exposes RuntimeContext for all child pages.
 *
 * Always renders children regardless of descriptor/bootstrap error state.
 * Error is surfaced via context (error field) for per-consumer use.
 * Global error rendering is deferred to per-consumer boundaries in S10c/S11
 * where pages actually consume the runtime. At S10a, all pages still render
 * demo data, so children must always be rendered.
 */
export function RuntimeProvider({ children }: RuntimeProviderProps) {
  const descriptor = useDescriptorSource();

  const apiClient = useMemo<ApiClient | null>(() => {
    if (!descriptor.data) {return null;}
    return createApiClient(descriptor.data);
  }, [descriptor.data]);

  const bootstrap = useGatewayBootstrap({ apiClient });

  const value = useMemo<RuntimeContextValue>(
    () => ({
      apiClient,
      profile: bootstrap.profile,
      agents: bootstrap.agents,
      bootstrapped: bootstrap.bootstrapped,
      bootstrapLoading: bootstrap.loading,
      error: descriptor.error ?? bootstrap.error,
      refreshBootstrap: bootstrap.refresh,
    }),
    [
      apiClient,
      bootstrap.profile,
      bootstrap.agents,
      bootstrap.bootstrapped,
      bootstrap.loading,
      bootstrap.error,
      bootstrap.refresh,
      descriptor.error,
    ],
  );

  return (
    <RuntimeContext.Provider value={value}>
      {children}
    </RuntimeContext.Provider>
  );
}

/** useApiClient — consume the typed gateway API client from runtime context. */
export function useApiClient(): ApiClient | null {
  return useContext(RuntimeContext).apiClient;
}

/** useBootstrap — consume gateway bootstrap state (profile, agents, bootstrapped). */
export function useBootstrap(): Omit<RuntimeContextValue, "apiClient"> {
  const { apiClient: _ignore, ...rest } = useContext(RuntimeContext);
  return rest;
}
