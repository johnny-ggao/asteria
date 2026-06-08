import { describe, expect, test } from "bun:test";

describe("@vulture/im-protocol package", () => {
  test("loads its barrel export", async () => {
    const mod = await import("./index");
    expect(mod).toBeDefined();
  });
});
