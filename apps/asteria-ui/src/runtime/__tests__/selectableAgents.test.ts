import { describe, expect, test } from "bun:test";

import { selectableAgents } from "../useGatewayBootstrap";

describe("selectableAgents (ADR-0015 stage 3)", () => {
  test("excludes worker-only agents from the conversation picker", () => {
    const items = [
      { id: "user-bot", name: "User Bot" },
      { id: "wkr", name: "Worker", workerOnly: true },
      { id: "standalone", name: "Standalone", workerOnly: false },
    ];
    expect(selectableAgents(items).map((a) => a.id)).toEqual([
      "user-bot",
      "standalone",
    ]);
  });

  test("returns every agent when none is worker-only", () => {
    const items = [
      { id: "a", name: "A" },
      { id: "b", name: "B" },
    ];
    expect(selectableAgents(items)).toEqual(items);
  });
});
