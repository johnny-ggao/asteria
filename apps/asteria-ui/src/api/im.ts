import type {
  ImPairingsResponse,
  ImStatusResponse,
} from "@vulture/protocol/src/v1/im";
import type { ApiClient } from "../runtime/apiClient";

export type { ImChannelStatuses, ImPairingsResponse, ImStatusResponse } from "@vulture/protocol/src/v1/im";
export type { ChannelId, ChannelStatus, Pairing, PendingPairing } from "@vulture/protocol/src/v1/im";

// Re-export the shell surface so the channels UI consumes one unified `api/im`
// module (Plan 03 interface contract), keeping imApi + imShell side by side.
export { imShell } from "./imShell";
export type {
  ImChannelConfig,
  ImConfig,
  ImCredentialPayload,
  ImPairingCommitRequest,
  ImShellPairing,
  ImShellPairingsView,
  ImShellPendingEntry,
  ImShellPeerRef,
  ImWeixinLoginPoll,
  ImWeixinLoginStart,
} from "./imShell";

export const imApi = {
  getStatus: (client: ApiClient) =>
    client.get<ImStatusResponse>("/v1/im/status"),

  listPairings: (client: ApiClient) =>
    client.get<ImPairingsResponse>("/v1/im/pairings"),
};
