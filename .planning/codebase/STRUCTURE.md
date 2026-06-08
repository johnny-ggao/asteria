---
title: OpenClaw Structure Map
focus: arch
generated_on: 2026-05-27
last_mapped_commit: 62a71361a98d87b2b35a45d0f5ab7627eeea0916
---

# OpenClaw Structure Map

OpenClaw is a pnpm workspace TypeScript project with native companion apps, plugin packages, docs, scripts, and generated build output. The workspace packages are declared in `pnpm-workspace.yaml`: root package `.`, `ui`, `packages/*`, and `extensions/*`.

## Root Layout

`package.json` defines the root npm package `openclaw`, the `openclaw` binary at `openclaw.mjs`, Node 22+ runtime expectations, pnpm scripts, published files, and plugin SDK export paths.

`openclaw.mjs` is the built-package executable wrapper. It checks Node version and imports `dist/entry.js` or `dist/entry.mjs`. Source entrypoint logic is in `src/entry.ts`.

`src/` contains the TypeScript core. High-traffic areas are `src/gateway/`, `src/agents/`, `src/channels/`, `src/commands/`, `src/cli/`, `src/config/`, `src/plugins/`, `src/plugin-sdk/`, `src/routing/`, `src/media/`, `src/media-understanding/`, `src/sessions/`, and `src/secrets/`.

`extensions/` contains first-party plugin and channel packages. Each package has its own `package.json`; most use `index.ts` as the plugin entry and `src/` for implementation and colocated tests.

`apps/` contains native clients: `apps/macos/`, `apps/ios/`, `apps/android/`, and shared Apple code in `apps/shared/OpenClawKit/`.

`ui/` contains the browser control UI package, with Vite config in `ui/vite.config.ts`, app entry in `ui/src/main.ts`, and UI modules under `ui/src/ui/`.

`docs/` contains Mintlify documentation, including docs navigation in `docs/docs.json`, English docs, generated locale trees such as `docs/zh-CN/`, and i18n metadata under `docs/.i18n/`.

`scripts/` contains build, release, generation, lint, install smoke, e2e, Docker/Podman, docs, and platform helper scripts.

`packages/` contains compatibility or wrapper packages such as `packages/clawdbot/` and `packages/moltbot/`.

`skills/` contains bundled agent skills shipped with the package.

`.planning/codebase/` contains generated repository maps and planning reference documents.

## Core Source Directories

`src/cli/` owns Commander-based CLI assembly, lazy command registration, command routing, gateway RPC helpers, completion, and sub-CLI modules. Useful starting points are `src/cli/run-main.ts`, `src/cli/program.ts`, `src/cli/program/build-program.ts`, and `src/cli/program/command-registry.ts`.

`src/commands/` owns command implementations that are used by CLI and sometimes gateway/internal flows. Important examples are `src/commands/agent.ts`, `src/commands/gateway-status.ts`, onboarding under `src/commands/onboarding/`, and channel commands under `src/commands/channels/`.

`src/gateway/` owns the control plane. The composition root is `src/gateway/server.impl.ts`; exports are through `src/gateway/server.ts`. Protocol schemas are in `src/gateway/protocol/`. Method handlers live under `src/gateway/server-methods/`. HTTP/control UI/OpenAI-compatible endpoints live in files such as `src/gateway/server-http.ts`, `src/gateway/control-ui.ts`, `src/gateway/openai-http.ts`, and `src/gateway/openresponses-http.ts`.

`src/agents/` owns embedded and CLI-backed agent runtime concerns. Look here for model config, model fallback, auth profiles, Pi integration, tools, skills, sandboxing, subagents, workspace handling, compaction, and process execution glue.

`src/channels/` owns shared channel contracts and behaviors: allowlists, command/mention gating, session metadata, typing, outbound adapters, plugin channel contracts, onboarding helpers, actions, status, and normalization.

`src/routing/` owns session key and routing helpers. `src/routing/session-key.ts` is the primary file for agent-scoped session key construction and normalization.

`src/config/` owns layered config parsing, validation, defaults, migrations, IO, path resolution, session store path helpers, plugin auto-enable, and channel/provider typed config definitions.

`src/plugins/` owns plugin discovery, loading, registry construction, runtime service facades, hooks, commands, installs, updates, and plugin services.

`src/plugin-sdk/` owns exported SDK surfaces for plugin authors. Root `package.json` maps `openclaw/plugin-sdk` and per-channel SDK exports to built files in `dist/plugin-sdk/`.

`src/media/` and `src/media-understanding/` own attachments, media pipelines, transcription, image/video understanding, and related provider integrations.

`src/acp/` owns Agent Client Protocol control-plane and runtime integration. ACP-related spawning also appears in `src/agents/acp-spawn.ts` and `src/commands/agent.ts`.

`src/terminal/` owns terminal UI primitives such as tables and palette handling. CLI progress helpers live in `src/cli/progress.ts`.

## Package and Workspace Organization

Root package output is generated into `dist/`, and package exports point to `dist/index.js`, `dist/plugin-sdk/*.js`, and `openclaw.mjs`.

The control UI is a separate workspace package in `ui/`. Its tests are configured with `ui/vitest.config.ts` and `ui/vitest.node.config.ts`.

Extension packages under `extensions/*` are workspace packages. Channel-like extensions include `extensions/telegram/`, `extensions/discord/`, `extensions/slack/`, `extensions/signal/`, `extensions/imessage/`, `extensions/whatsapp/`, `extensions/msteams/`, `extensions/matrix/`, `extensions/zalo/`, `extensions/zalouser/`, and many others. Tool/provider/service plugins also live here, such as `extensions/diffs/`, `extensions/memory-core/`, `extensions/memory-lancedb/`, and `extensions/diagnostics-otel/`.

Native apps are not pnpm packages. `apps/macos/` is Swift/SwiftUI, `apps/ios/` is Swift/SwiftUI with watch/share/widget targets, `apps/android/` is Kotlin/Gradle, and `apps/shared/OpenClawKit/` is shared Swift package code.

## Naming Conventions and Patterns

TypeScript source uses ESM imports and colocated tests with `*.test.ts`. E2E tests use `*.e2e.test.ts`. Runtime-only lazy boundaries often use `*.runtime.ts`, as seen in files like `src/agents/command-poll-backoff.runtime.ts`.

Gateway method handlers are named by domain under `src/gateway/server-methods/`, for example `chat.ts`, `config.ts`, `channels.ts`, `nodes.ts`, `sessions.ts`, and `secrets.ts`.

Channel plugins generally expose `ChannelPlugin` implementations through `channel.ts` and runtime helpers through `runtime.ts`. Extension tests are usually colocated in the same `src/` folder.

Session keys use `agent:<agentId>:<scope>` as the canonical scoped format. Helpers in `src/routing/session-key.ts` and `src/sessions/session-key-utils.ts` should be preferred over manual string construction.

Product naming is `OpenClaw` in docs/UI headings and `openclaw` for CLI, package, binary, path, and config keys.

## Generated and Build Output

`dist/` is the main build output and is produced by scripts in `package.json` such as `pnpm build` and `scripts/tsdown-build.mjs`.

`dist/protocol.schema.json` is generated by `pnpm protocol:gen`; Swift gateway models are generated by `pnpm protocol:gen:swift` into `apps/macos/Sources/OpenClawProtocol/GatewayModels.swift`.

`src/canvas-host/a2ui/.bundle.hash` is generated by the A2UI bundle process and should be regenerated only through `pnpm canvas:a2ui:bundle` or `scripts/bundle-a2ui.sh`.

Native build outputs are under platform tool directories such as `apps/android/app/build/`, Xcode derived output outside the repo, and packaged macOS artifacts created by `scripts/package-mac-app.sh`.

Coverage and transient reports are conventionally written to tool-specific output directories such as `coverage/` and `.artifacts/` when relevant scripts run.

## Docs Locations

Top-level docs live under `docs/`. Channel docs are in `docs/channels/`; gateway docs are in `docs/gateway/`; CLI docs are in `docs/cli/`; concept docs are in `docs/concepts/`; platform docs are in `docs/platforms/`; install docs are in `docs/install/`; node/mobile capability docs are in `docs/nodes/`.

Docs i18n data lives in `docs/.i18n/`. Generated Chinese docs live in `docs/zh-CN/` and should not be edited unless explicitly requested. Japanese docs live in `docs/ja-JP/`.

Release docs and references live under `docs/reference/`, including release process material. Mac release guidance is under `docs/platforms/mac/`.

## Test Locations and Commands

Most TypeScript tests are colocated next to source files as `*.test.ts`. Gateway-focused tests are under `src/gateway/` and run with `vitest.gateway.config.ts`. Channel tests use `vitest.channels.config.ts`; extension tests use `vitest.extensions.config.ts`; live tests use `vitest.live.config.ts`; e2e tests use `vitest.e2e.config.ts`.

Root test orchestration is through `pnpm test`, which calls `scripts/test-parallel.mjs`. Targeted tests can be run with `pnpm exec vitest run path/to/file.test.ts` or a config-specific command like `pnpm exec vitest run --config vitest.gateway.config.ts src/gateway/server-chat.agent-events.test.ts`.

Android tests are under `apps/android/app/src/test/java/`. iOS tests are under `apps/ios/Tests/`. macOS tests are under `apps/macos/Tests/`. Shared Swift package tests are under `apps/shared/OpenClawKit/Tests/`.

UI tests are under `ui/src/ui/` and run through `pnpm --dir ui test` or the root `pnpm test:ui` script.

## Where to Look for Common Changes

Gateway startup, auth, bind, discovery, TLS, control UI, reload, health, or sidecar behavior: start with `src/gateway/server.impl.ts`, then follow helpers under `src/gateway/server-*.ts`.

Gateway protocol additions: update schemas under `src/gateway/protocol/schema/`, handlers under `src/gateway/server-methods/`, UI/native clients as needed, and generated protocol outputs.

CLI command changes: start with `src/cli/program/command-registry.ts`, the relevant `src/cli/*-cli.ts` or `src/cli/<domain>-cli/` module, and the implementation under `src/commands/`.

Agent runtime/model behavior: start with `src/commands/agent.ts`, `src/agents/model-selection.ts`, `src/agents/model-fallback.ts`, `src/agents/models-config.ts`, and `src/agents/pi-embedded.ts`.

Session and routing behavior: start with `src/routing/session-key.ts`, `src/config/sessions/`, and `src/sessions/`.

New or changed channel behavior: start with shared contracts in `src/channels/plugins/types.plugin.ts`, shared helpers in `src/channels/`, the channel package under `extensions/<id>/`, and docs in `docs/channels/<id>.md`.

Plugin runtime or SDK changes: start with `src/plugins/registry.ts`, `src/plugins/runtime/`, `src/plugin-sdk/`, and `package.json` exports.

Control UI changes: start with `ui/src/main.ts`, `ui/src/ui/app.ts`, `ui/src/ui/gateway.ts`, and gateway asset serving in `src/infra/control-ui-assets.ts` plus `src/gateway/control-ui.ts`.

Native app gateway/node changes: start with `apps/macos/Sources/OpenClaw/`, `apps/ios/Sources/Gateway/`, `apps/ios/Sources/Capabilities/`, `apps/android/app/src/main/java/ai/openclaw/app/gateway/`, and `apps/android/app/src/main/java/ai/openclaw/app/node/`.

Docs-only changes: edit English docs under `docs/` first, keep Mintlify links root-relative inside docs, and avoid editing generated `docs/zh-CN/` unless explicitly asked.
