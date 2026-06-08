import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";

describe("legacy run protocol removal", () => {
  test("does not keep the deprecated v1 run protocol module", () => {
    expect(existsSync(join(import.meta.dir, "run.ts"))).toBe(false);
    expect(existsSync(join(import.meta.dir, "run.test.ts"))).toBe(false);
  });
});
