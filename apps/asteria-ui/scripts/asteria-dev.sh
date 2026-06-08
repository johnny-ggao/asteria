#!/usr/bin/env bash
# Bring up the full Asteria dev stack for the minimal chat slice:
#   1) openclaw/Asteria gateway (chatCompletions enabled, qwen model)
#   2) /v1 adapter (vulture REST+SSE  <->  openclaw OpenAI endpoint)
#   3) Vite frontend (browser dev, pointed at the adapter via .env.local)
#
# Requires a Qwen/DashScope key in the environment (never commit it):
#   DASHSCOPE_API_KEY=sk-... ./scripts/asteria-dev.sh
set -euo pipefail
: "${DASHSCOPE_API_KEY:?set DASHSCOPE_API_KEY (DashScope/Qwen, China compatible-mode)}"

UI_DIR="$(cd "$(dirname "$0")/.." && pwd)"
OC_ROOT="$(cd "$UI_DIR/../.." && pwd)"   # openclaw fork root
STATE="${ASTERIA_STATE_DIR:-/tmp/asteria-dev/state}"
GW_PORT="${ASTERIA_GATEWAY_PORT:-18910}"
ADAPTER_PORT="${ADAPTER_PORT:-5180}"
TOKEN="${ASTERIA_GATEWAY_TOKEN:-asteria-dev-token}"

mkdir -p "$STATE"
if [ ! -f "$STATE/openclaw.json" ]; then
  cat > "$STATE/openclaw.json" <<JSON
{
  "gateway": { "mode": "local",
    "auth": { "mode": "token", "token": "$TOKEN" },
    "http": { "endpoints": { "chatCompletions": { "enabled": true } } } },
  "models": { "providers": { "qwen": {
    "baseUrl": "https://dashscope.aliyuncs.com/compatible-mode/v1",
    "apiKey": "\${DASHSCOPE_API_KEY}", "api": "openai-completions",
    "models": [ { "id": "qwen3.6-plus", "name": "Qwen3.6 Plus", "reasoning": false,
                  "input": ["text"], "contextWindow": 131072, "maxTokens": 8192 } ] } } },
  "agents": { "defaults": { "model": { "primary": "qwen/qwen3.6-plus" }, "verboseDefault": "full" } }
}
JSON
fi

cleanup() { kill "${GW:-}" "${AD:-}" 2>/dev/null || true; }
trap cleanup EXIT INT TERM

echo "[asteria-dev] gateway :$GW_PORT"
# Gateway must run with CWD at the openclaw fork root (its build/run resolves
# entries relative to CWD), so wrap the launch in a subshell that cd's there.
( cd "$OC_ROOT" && \
  OPENCLAW_NO_RESPAWN=1 OPENCLAW_STATE_DIR="$STATE" OPENCLAW_CONFIG_PATH="$STATE/openclaw.json" \
  OPENCLAW_GATEWAY_PORT="$GW_PORT" OPENCLAW_SKIP_CHANNELS=1 OPENCLAW_SKIP_BROWSER_CONTROL_SERVER=1 \
  DASHSCOPE_API_KEY="$DASHSCOPE_API_KEY" \
  node scripts/run-node.mjs gateway run --bind loopback ) &
GW=$!

# wait for gateway health
for _ in $(seq 1 90); do curl -sf -m2 "http://127.0.0.1:$GW_PORT/health" >/dev/null 2>&1 && break; sleep 1; done

echo "[asteria-dev] adapter :$ADAPTER_PORT"
ADAPTER_PORT="$ADAPTER_PORT" ASTERIA_GATEWAY_URL="http://127.0.0.1:$GW_PORT" \
  ASTERIA_GATEWAY_TOKEN="$TOKEN" ASTERIA_AGENT_ID=main \
  bun "$UI_DIR/adapter/server.ts" &
AD=$!

echo "[asteria-dev] frontend dev :5175  (open http://127.0.0.1:5175)"
cd "$UI_DIR" && bun run dev
