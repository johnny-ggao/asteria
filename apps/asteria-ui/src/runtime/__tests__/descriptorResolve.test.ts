import { describe, expect, test } from "bun:test";
import {
  DEV_RUNTIME_JSON_PATH,
  fetchDevRuntimeJson,
  invokeTauriRuntimeWithRetry,
  parseRuntimeBase,
  runtimeBaseFromEnv,
} from "../descriptorResolve";

describe("descriptorResolve", () => {
  test("parseRuntimeBase accepts gateway descriptor shape", () => {
    expect(
      parseRuntimeBase({
        gateway: { port: 4099 },
        token: "TRdrtRpGZeaDqFTO1-5M_givOdXECJjhmhnBrcg9uKs",
      }),
    ).toEqual({
      gateway: { port: 4099 },
      token: "TRdrtRpGZeaDqFTO1-5M_givOdXECJjhmhnBrcg9uKs",
    });
  });

  test("runtimeBaseFromEnv rejects Vite dev port 5175", () => {
    const result = runtimeBaseFromEnv("5175", "token");
    expect(result.data).toBeNull();
    expect(result.error).toContain("5175");
  });

  test("fetchDevRuntimeJson parses dev runtime endpoint", async () => {
    const fetchFn = async () =>
      new Response(
        JSON.stringify({
          gateway: { port: 4099 },
          token: "abc",
        }),
        { status: 200 },
      );

    await expect(fetchDevRuntimeJson(fetchFn)).resolves.toEqual({
      gateway: { port: 4099 },
      token: "abc",
    });
    expect(await fetchDevRuntimeJson(fetchFn)).not.toBeNull();
  });

  test("fetchDevRuntimeJson returns null when endpoint is missing", async () => {
    const fetchFn = async () => new Response("", { status: 404 });
    await expect(fetchDevRuntimeJson(fetchFn)).resolves.toBeNull();
  });

  test("invokeTauriRuntimeWithRetry waits until runtime is ready", async () => {
    let attempts = 0;
    const invokeFn = async () => {
      attempts += 1;
      if (attempts < 3) {
        throw new Error("runtime not yet initialized");
      }
      return {
        gateway: { port: 4099 },
        token: "ready-token",
      };
    };

    const result = await invokeTauriRuntimeWithRetry(invokeFn, { maxAttempts: 5 });
    expect(result).toEqual({
      gateway: { port: 4099 },
      token: "ready-token",
    });
    expect(attempts).toBe(3);
  });

  test("DEV_RUNTIME_JSON_PATH stays stable for vite plugin and frontend fetch", () => {
    expect(DEV_RUNTIME_JSON_PATH).toBe("/__vulture/runtime.json");
  });
});
