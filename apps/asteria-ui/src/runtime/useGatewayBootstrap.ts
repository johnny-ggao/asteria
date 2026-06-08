import { useCallback, useEffect, useState } from "react";
import type { ApiClient } from "./apiClient";

/**
 * Minimal bootstrap profile view for the frontend.
 */
export interface ProfileView {
  id: string;
  name: string;
  activeAgentId: string;
}

export interface Agent {
  id: string;
  name: string;
  description?: string;
  /** Model identifier as returned by the gateway (e.g. "claude-sonnet-4.5"). */
  model?: string;
  /** Optional avatar identifier (preset key). */
  avatar?: string;
  /**
   * ADR-0015 stage 3: a worker-only agent (a plugin worker that did not opt into
   * standalone) is hidden from the conversation agent picker — see
   * `selectableAgents`. Absent ⇒ directly selectable.
   */
  workerOnly?: boolean;
}

export interface UseGatewayBootstrapOptions {
  apiClient: ApiClient | null;
}

export interface UseGatewayBootstrapResult {
  profile: ProfileView | null;
  agents: Agent[];
  bootstrapped: boolean;
  error: string | null;
  loading: boolean;
}

async function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Agents the user may pick to drive a conversation. Worker-only agents
 * (ADR-0015 stage 3 plugin workers) are excluded — they are reachable only as
 * another agent's `worker`, never selected directly. Pure + exported so the
 * filter is unit-tested without standing up the hook.
 */
export function selectableAgents(items: Agent[]): Agent[] {
  return items.filter((a) => !a.workerOnly);
}

/**
 * useGatewayBootstrap — retry loop (profile + agents) with 30-attempt backoff.
 * Trimmed to frontend needs; pattern from apps/desktop-ui/src/app/useGatewayBootstrap.ts.
 * S0: inert (not yet called by any page). Later slices wire it.
 */
export function useGatewayBootstrap(
  opts: UseGatewayBootstrapOptions,
): UseGatewayBootstrapResult & { refresh: () => Promise<boolean> } {
  const { apiClient } = opts;
  const [profile, setProfile] = useState<ProfileView | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [bootstrapped, setBootstrapped] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadGatewayState = useCallback(async (): Promise<boolean> => {
    if (!apiClient) {return false;}
    setLoading(true);
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      try {
        const [profileResult, agentResp] = await Promise.all([
          apiClient.get<{ id: string; name: string; activeAgentId?: string }>("/v1/profile"),
          // GET /v1/agents returns an AgentListResponse envelope ({ items: Agent[] }),
          // NOT a bare array (see apps/frontend/src/api/agents.ts agentsApi.list).
          apiClient.get<{ items: Agent[] }>("/v1/agents"),
        ]);
        setProfile({
          id: profileResult.id,
          name: profileResult.name,
          activeAgentId: profileResult.activeAgentId ?? "",
        });
        // Always store an array — guard against shape drift so consumers can
        // safely call agents.find/.map (a non-array here white-screens the app).
        // ADR-0015 stage 3: worker-only agents are filtered out of the picker.
        setAgents(
          selectableAgents(Array.isArray(agentResp?.items) ? agentResp.items : []),
        );
        setBootstrapped(true);
        setError(null);
        setLoading(false);
        return true;
      } catch (e: unknown) {
        lastError = e;
        if (attempt < 29) {
          await delay(Math.min(1000 * 2 ** attempt, 10_000));
        }
      }
    }
    const msg = lastError instanceof Error ? lastError.message : String(lastError);
    setError(`网关连接失败：${msg}`);
    setLoading(false);
    return false;
  }, [apiClient]);

  useEffect(() => {
    void loadGatewayState();
  }, [loadGatewayState]);

  return {
    profile,
    agents,
    bootstrapped,
    error,
    loading,
    refresh: loadGatewayState,
  };
}
