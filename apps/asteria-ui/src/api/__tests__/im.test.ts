import { imApi } from "../im";
import type {
  ChannelId,
  ChannelStatus,
  Pairing,
  PendingPairing,
} from "../im";

test("re-exports the IM protocol types Plan 03 imports", () => {
  // Compile-time assertion: these type-only re-exports must exist on ../im so
  // the channels UI can import them from the api layer without reaching into
  // @vulture/protocol directly. Shaping plausible values forces the compiler
  // to resolve each re-exported name; a missing re-export fails typecheck.
  const channel = "feishu" satisfies ChannelId;
  const status: ChannelStatus = { phase: "idle" };
  const pairing: Pairing = {
    id: "p1",
    peer: { kind: "user", id: "u1" },
    channelId: "feishu",
    agentId: "a1",
    conversationId: "c1",
    profileId: "prof1",
    createdAt: 0,
  };
  const pending: PendingPairing = {
    code: "482917",
    channelId: "feishu",
    peer: { kind: "user", id: "u1" },
    createdAt: 0,
    expiresAt: 1,
  };
  expect(channel).toBe("feishu");
  expect(status.phase).toBe("idle");
  expect(pairing.id).toBe("p1");
  expect(pending.code).toBe("482917");
});

test("getStatus calls GET /v1/im/status", async () => {
  const calls: string[] = [];
  const client = {
    get: async (p: string) => {
      calls.push(`GET ${p}`);
      return { channels: {} };
    },
  } as any;
  await imApi.getStatus(client);
  expect(calls).toEqual(["GET /v1/im/status"]);
});

test("listPairings calls GET /v1/im/pairings", async () => {
  const calls: string[] = [];
  const client = {
    get: async (p: string) => {
      calls.push(`GET ${p}`);
      return { paired: [], pending: [] };
    },
  } as any;
  const result = await imApi.listPairings(client);
  expect(calls).toEqual(["GET /v1/im/pairings"]);
  expect(result.paired).toEqual([]);
  expect(result.pending).toEqual([]);
});
