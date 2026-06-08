import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

const DEV_RUNTIME_JSON_ROUTE = "/__vulture/runtime.json";

function findRuntimeJsonPath(): string | null {
  const frontendRoot = resolve(fileURLToPath(new URL(".", import.meta.url)));
  const repoRoot = resolve(frontendRoot, "..", "..");
  const candidates = [
    process.env.VULTURE_RUNTIME_JSON,
    resolve(repoRoot, ".dev-data", "runtime.json"),
    resolve(process.cwd(), ".dev-data", "runtime.json"),
    join(homedir(), "Library", "Application Support", "Vulture", "runtime.json"),
  ].filter((path): path is string => Boolean(path));

  return candidates.find((path) => existsSync(path)) ?? null;
}

/**
 * Serves the live runtime descriptor JSON during browser-only Vite dev so the
 * frontend can reach the Python gateway without hard-coding a stale port.
 */
export function vultureRuntimeDevPlugin(): Plugin {
  return {
    name: "vulture-runtime-dev",
    configureServer(server) {
      server.middlewares.use(DEV_RUNTIME_JSON_ROUTE, (req, res, next) => {
        if (req.method !== "GET") {
          next();
          return;
        }

        const runtimePath = findRuntimeJsonPath();
        if (!runtimePath) {
          res.statusCode = 404;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(JSON.stringify({ error: "runtime.json not found" }));
          return;
        }

        try {
          const body = readFileSync(runtimePath, "utf8");
          res.statusCode = 200;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(body);
        } catch (error) {
          res.statusCode = 500;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(
            JSON.stringify({
              error: error instanceof Error ? error.message : String(error),
            }),
          );
        }
      });
    },
  };
}
