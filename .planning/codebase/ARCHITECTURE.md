---
title: OpenClaw Architecture Map
focus: arch
generated_on: 2026-05-27
last_mapped_commit: 62a71361a98d87b2b35a45d0f5ab7627eeea0916
---

# OpenClaw Architecture Map

OpenClaw is organized as a local-first control plane for routing messages and device/app events into agent sessions, then delivering final responses back to the originating surface. The center of gravity is the gateway server in `src/gateway/server.impl.ts`, which composes config, auth, plugin registry, channel lifecycle, WebSocket/HTTP handlers, node/device presence, cron, discovery, health, secrets, and agent event broadcasting.

## Control-plane Pattern

The gateway is the control plane: it owns connection auth, protocol methods, runtime state, channel start/stop, node registry, session coordination, and request dispatch. Clients and native apps connect over the gateway protocol defined under `src/gateway/protocol/`, with schemas split across files such as `src/gateway/protocol/schema/frames.ts`, `src/gateway/protocol/schema/channels.ts`, `src/gateway/protocol/schema/sessions.ts`, and `src/gateway/protocol/schema/nodes.ts`.

CLI startup enters through `openclaw.mjs`, which loads `dist/entry.js` after Node version checks. Development execution uses `scripts/run-node.mjs` to rebuild stale `dist/` output before re-entering `openclaw.mjs`. TypeScript entrypoint logic lives in `src/entry.ts`, which normalizes runtime environment and loads `src/cli/run-main.ts`.

The foreground gateway command is registered in `src/cli/gateway-cli/register.ts` and implemented in `src/cli/gateway-cli/run.ts`. That command validates config and bind/auth options, then calls `startGatewayServer()` from `src/gateway/server.ts`, which re-exports the implementation in `src/gateway/server.impl.ts`.

## Major Layers

The CLI layer lives in `src/cli/` and `src/commands/`. `src/cli/run-main.ts` handles command routing, lazy registration, plugin CLI commands, and lifecycle cleanup. Command implementations such as `src/commands/agent.ts` and gateway-specific CLI modules call into the lower runtime layers.

The gateway layer lives in `src/gateway/`. `src/gateway/server.impl.ts` is the composition root; method handlers are registered through `src/gateway/server-methods.ts`, `src/gateway/server-methods-list.ts`, and focused handlers under `src/gateway/server-methods/`. HTTP and WebSocket runtime creation is split into helpers such as `src/gateway/server-http.ts`, `src/gateway/server-ws-runtime.ts`, and `src/gateway/server-runtime-state.ts`.

The agent runtime layer lives in `src/agents/` plus the agent command orchestration in `src/commands/agent.ts`. It wraps Pi agent execution (`src/agents/pi-embedded.ts`, `src/agents/pi-embedded-runner/`), CLI-backed agent modes (`src/agents/cli-runner.ts`, `src/agents/cli-backends.ts`), model selection/failover (`src/agents/model-selection.ts`, `src/agents/model-fallback.ts`, `src/agents/models-config.ts`), tools (`src/agents/tools/`), skills (`src/agents/skills/`), and sandbox/process execution (`src/agents/sandbox/`, `src/process/`).

The channel layer is split between shared channel utilities in `src/channels/`, built-in channel implementations in directories like `src/telegram/`, `src/discord/`, `src/slack/`, `src/signal/`, `src/imessage/`, `src/web/`, and extension packages under `extensions/*`. Shared adapter contracts live in `src/channels/plugins/types.plugin.ts`, `src/channels/plugins/types.adapters.ts`, and `src/channels/plugins/types.core.ts`.

The plugin layer lives in `src/plugins/`, `src/plugin-sdk/`, and `extensions/*`. Core plugin registration state is represented by `PluginRegistry` in `src/plugins/registry.ts`; runtime services exposed to plugins are constructed in `src/plugins/runtime/index.ts`; external-facing SDK exports are exposed from `src/plugin-sdk/` and through `package.json` export paths like `./plugin-sdk/telegram`.

The config and state layer lives in `src/config/`, `src/sessions/`, `src/secrets/`, and related `src/agents/auth-profiles/` modules. The canonical mutable state directory defaults to `~/.openclaw`, resolved by `src/config/paths.ts`; config defaults and validation are accessed through `src/config/config.ts` and implementation files such as `src/config/io.ts`, `src/config/types.ts`, and `src/config/validation.ts`.

## Inbound-to-response Data Flow

1. A channel adapter receives an external message in a built-in channel directory or extension package, then normalizes the event into shared channel/message shapes from `src/channels/`.
2. Channel access policy, allowlists, mention gating, command gating, pairing, and group/thread handling use helpers such as `src/channels/allow-from.ts`, `src/channels/mention-gating.ts`, `src/channels/command-gating.ts`, `src/channels/thread-binding-id.ts`, and `src/channels/session.ts`.
3. Routing and session identity are encoded through `src/routing/session-key.ts`. Agent-scoped keys use shapes like `agent:<agentId>:<scope>`, and peer sessions can include channel, account, peer kind, peer id, and thread suffixes.
4. Inbound messages are dispatched through `src/auto-reply/dispatch.ts`, which finalizes inbound context and uses `src/auto-reply/reply/dispatch-from-config.ts` to resolve the reply path.
5. Reply delivery ordering and final-only external delivery discipline are handled by `src/auto-reply/reply/reply-dispatcher.ts`. It serializes tool, block, and final replies and tracks pending work for gateway restart coordination.
6. Agent execution is invoked through `src/commands/agent.ts`. This resolves the session, model, fallback behavior, auth profile, skills snapshot, workspace, and session transcript before running the embedded Pi agent or a CLI-backed agent.
7. Agent events are emitted through `src/infra/agent-events.js` consumers and bridged into gateway chat state by `src/gateway/server-chat.ts`, which buffers assistant text, suppresses silent heartbeat output when needed, and broadcasts tool/final events to connected control clients.
8. Final response payloads are normalized in `src/auto-reply/reply/normalize-reply.ts` and delivered by the channel-specific outbound adapter, usually through `src/channels/plugins/outbound/*` or an extension-specific `src/channel.ts`/`src/send.ts`.

## Gateway Entry Points and APIs

The core foreground gateway path is `openclaw.mjs` -> `dist/entry.js` -> `src/entry.ts` -> `src/cli/run-main.ts` -> `src/cli/gateway-cli/run.ts` -> `src/gateway/server.impl.ts`.

Gateway RPC clients use helpers under `src/gateway/client.ts` and `src/cli/gateway-rpc.ts`. Browser/control UI HTTP handling is in `src/gateway/control-ui.ts`, `src/gateway/control-ui-routing.ts`, and `src/gateway/server-http.ts`. OpenAI-compatible HTTP endpoints live in `src/gateway/openai-http.ts` and `src/gateway/openresponses-http.ts`.

Gateway protocol methods are grouped under `src/gateway/server-methods/`: chat in `src/gateway/server-methods/chat.ts`, agent jobs in `src/gateway/server-methods/agent.ts`, config in `src/gateway/server-methods/config.ts`, channels in `src/gateway/server-methods/channels.ts`, nodes in `src/gateway/server-methods/nodes.ts`, sessions in `src/gateway/server-methods/sessions.ts`, secrets in `src/gateway/server-methods/secrets.ts`, and health/logs/cron/push in sibling files.

## Key Abstractions

`GatewayServer` and `GatewayServerOptions` in `src/gateway/server.impl.ts` define the gateway process lifecycle and startup options. Runtime state is assembled by `src/gateway/server-runtime-state.ts`, while sidecar startup is split into helpers like `src/gateway/server-startup.ts`, `src/gateway/server-discovery-runtime.ts`, and `src/gateway/server-tailscale.ts`.

`ChannelPlugin` in `src/channels/plugins/types.plugin.ts` is the main channel extension contract. It combines metadata, capabilities, config resolution, setup, pairing, security, groups, mentions, outbound, status, gateway methods, auth, commands, streaming, threading, messaging, agent prompt, directory, resolver, actions, heartbeat, and channel-owned agent tools.

`PluginRegistry` in `src/plugins/registry.ts` collects plugin tools, hooks, typed hooks, channels, providers, gateway handlers, HTTP routes, CLI registrars, services, commands, diagnostics, and plugin records. `src/channels/plugins/index.ts` reads channel plugins from the active plugin registry instead of hard-coding implementations.

Session key utilities in `src/routing/session-key.ts` are a central boundary. They normalize agent IDs, construct main and peer session keys, derive group history keys, and add thread suffixes. `src/config/sessions/paths.ts` maps session state to `agents/<agentId>/sessions/` under the resolved state directory.

Model and credential abstractions are split between model catalog/config files in `src/agents/models-config.ts`, model selection in `src/agents/model-selection.ts`, fallback in `src/agents/model-fallback.ts`, auth profiles in `src/agents/auth-profiles/`, and secret resolution in `src/secrets/`.

## State and Config Boundaries

Persistent configuration is resolved by `src/config/paths.ts` and loaded/written through `src/config/io.ts` behind exports in `src/config/config.ts`. Default config path is `~/.openclaw/openclaw.json`, with environment overrides such as `OPENCLAW_CONFIG_PATH` and `OPENCLAW_STATE_DIR` handled in `src/config/paths.ts`.

Runtime mutable state is separated from repo code. Sessions and transcripts are under `~/.openclaw/agents/<agentId>/sessions/`, resolved by `src/config/sessions/paths.ts`. The session store is manipulated by `src/config/sessions/store.ts`, while transcript-level behavior is handled by `src/config/sessions/transcript.ts` and `src/sessions/`.

Gateway runtime config is snapshotted at startup and reload boundaries. `src/gateway/server.impl.ts` validates config, migrates legacy config, applies plugin auto-enable, prepares secret snapshots, seeds control UI origins, and wires reload handlers from `src/gateway/server-reload-handlers.ts` and `src/gateway/config-reload.ts`.

Secrets are resolved into runtime snapshots rather than letting arbitrary callers read raw credential stores. The gateway startup path uses `src/secrets/runtime.ts` and logs auth-surface diagnostics for configured SecretRefs. Plugin model-auth helpers in `src/plugins/runtime/index.ts` intentionally strip profile steering fields before resolving provider credentials.

## Native App Relationship

The macOS app in `apps/macos/Sources/OpenClaw/` is the primary native companion for running and controlling the local gateway. It shares protocol models generated into `apps/macos/Sources/OpenClawProtocol/GatewayModels.swift` from `src/gateway/protocol/schema.ts` via `pnpm protocol:gen:swift`.

The iOS app in `apps/ios/Sources/` and Android app in `apps/android/app/src/main/java/ai/openclaw/app/` act as mobile nodes/control clients. They discover/connect to the gateway, authenticate devices, expose device capabilities, and invoke node handlers. Representative code includes `apps/ios/Sources/Gateway/GatewayConnectionController.swift`, `apps/ios/Sources/Capabilities/NodeCapabilityRouter.swift`, `apps/android/app/src/main/java/ai/openclaw/app/gateway/GatewaySession.kt`, and `apps/android/app/src/main/java/ai/openclaw/app/node/InvokeDispatcher.kt`.

Shared Apple platform code lives under `apps/shared/OpenClawKit/`. The control UI web app lives in `ui/` and is served by the gateway when control UI is enabled; the gateway resolves built assets through `src/infra/control-ui-assets.ts` and serves them through the gateway HTTP/control UI layer.

## Extension and Plugin Boundaries

Extension packages under `extensions/*` are pnpm workspace packages. Most channel extensions expose an `index.ts`, a `package.json`, and implementation files under `extensions/<id>/src/`, often including `channel.ts`, `runtime.ts`, `send.ts`, `monitor.ts`, `accounts.ts`, `onboarding.ts`, and tests.

Core shared channel behavior belongs under `src/channels/`, while extension-specific protocol/API details belong inside the relevant `extensions/<id>/` package. SDK exports in `src/plugin-sdk/` provide stable import surfaces so plugin packages do not reach into arbitrary core internals.

Plugin runtime services in `src/plugins/runtime/` are the boundary for tools, config, events, logging, media, system services, TTS/STT, model auth, and channel helpers. Registration-time checks in `src/plugins/registry.ts` enforce method collisions, hook policy, HTTP route normalization, and structured registry records.
