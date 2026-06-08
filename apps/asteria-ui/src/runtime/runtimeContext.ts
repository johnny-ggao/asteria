import { createContext } from "react";
import type { ApiClient } from "./apiClient";
import type { ProfileView, Agent } from "./useGatewayBootstrap";

export interface RuntimeContextValue {
  apiClient: ApiClient | null;
  profile: ProfileView | null;
  agents: Agent[];
  bootstrapped: boolean;
  bootstrapLoading: boolean;
  error: string | null;
  refreshBootstrap: () => Promise<boolean>;
}

export const RuntimeContext = createContext<RuntimeContextValue>({
  apiClient: null,
  profile: null,
  agents: [],
  bootstrapped: false,
  bootstrapLoading: false,
  error: null,
  refreshBootstrap: async () => false,
});
