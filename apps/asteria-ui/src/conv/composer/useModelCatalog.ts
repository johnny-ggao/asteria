/**
 * useModelCatalog — shared model settings catalog hook (D-M2).
 * Single source for SetModels and Composer ModelPicker.
 */

import { useEffect, useState, useCallback } from "react";
import { useApiClient } from "../../runtime/RuntimeProvider";
import { modelSettingsApi, type Connection } from "../../api/modelSettings";

export interface ModelCatalogState {
  phase: "loading" | "loaded" | "error";
  providers: Connection[];
}

export function useModelCatalog(): ModelCatalogState & { refresh: () => Promise<void> } {
  const apiClient = useApiClient();
  const [state, setState] = useState<ModelCatalogState>({
    phase: "loading",
    providers: [],
  });

  const fetch = useCallback(async () => {
    if (!apiClient) {
      return;
    }
    setState((prev) =>
      prev.phase === "loaded" ? prev : { ...prev, phase: "loading" },
    );
    try {
      const response = await modelSettingsApi.get(apiClient);
      // Wire field is `connections` (ADR-0004); the hook keeps the `providers`
      // public shape until the Phase 5 UI rework. For preset connections the
      // connectionId equals the legacy provider id, so the mapping is 1:1.
      const rawConnections = Array.isArray(response?.connections) ? response.connections : [];
      const providers = rawConnections.map((p) => ({
        ...p,
        models: Array.isArray(p?.models) ? p.models : [],
        authProfiles: Array.isArray(p?.authProfiles) ? p.authProfiles : [],
        authOrder: Array.isArray(p?.authOrder) ? p.authOrder : [],
      }));
      setState({
        phase: "loaded",
        providers,
      });
    } catch {
      setState((prev) => ({ ...prev, phase: "error" }));
    }
  }, [apiClient]);

  useEffect(() => {
    if (apiClient) {
      void fetch();
    }
  }, [apiClient, fetch]);

  return { ...state, refresh: fetch };
}

export type UseModelCatalogResult = ReturnType<typeof useModelCatalog>;
