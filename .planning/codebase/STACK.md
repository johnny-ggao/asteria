---
title: Technology Stack
focus: tech
generated_on: 2026-05-27
last_mapped_commit: 62a71361a98d87b2b35a45d0f5ab7627eeea0916
---

# Technology Stack

## Languages

- TypeScript is the primary implementation language for the gateway, CLI, agents, channels, plugins, and tests under `src/`, `extensions/`, `packages/`, `scripts/`, and `ui/`.
- JavaScript and MJS are used for Node entrypoints and build scripts, including `openclaw.mjs`, `scripts/run-node.mjs`, `scripts/tsdown-build.mjs`, and other release/test helpers under `scripts/`.
- Swift is used for native Apple clients and shared app libraries under `apps/macos/`, `apps/ios/`, and `apps/shared/OpenClawKit/`.
- Kotlin is used for the Android app under `apps/android/`.
- Shell scripts support packaging, smoke tests, Docker e2e flows, release checks, and mobile build orchestration under `scripts/` and `apps/android/scripts/`.

## Runtime Baseline

- The published package is ESM (`"type": "module"`) with CLI binary `openclaw` mapped to `openclaw.mjs` in `package.json`.
- Node is required at `>=22.12.0` via `package.json` `engines.node`.
- TypeScript targets `ES2023` and uses `NodeNext` modules/module resolution in `tsconfig.json`.
- Native Apple code targets macOS 15 and iOS 18, with Swift 6.x settings in `apps/macos/Package.swift`, `apps/ios/project.yml`, and `apps/shared/OpenClawKit/Package.swift`.
- Android targets compile SDK 36, min SDK 31, target SDK 35, Java 17, Kotlin 2.2.21, and Android Gradle Plugin 9.0.1 in `apps/android/build.gradle.kts` and `apps/android/app/build.gradle.kts`.

## Package Managers And Workspaces

- pnpm is the canonical Node package manager: `package.json` declares `packageManager: pnpm@10.23.0`, and `pnpm-lock.yaml` is present.
- `pnpm-workspace.yaml` includes the root package, `ui`, `packages/*`, and `extensions/*`.
- Workspace packages include extension packages such as `extensions/telegram/package.json`, `extensions/discord/package.json`, `extensions/matrix/package.json`, and runtime/support packages under `packages/*`.
- pnpm install policy uses `onlyBuiltDependencies` for native packages such as `node-llama-cpp`, `sharp`, `@whiskeysockets/baileys`, `@matrix-org/matrix-sdk-crypto-nodejs`, and `@napi-rs/canvas`.
- SwiftPM drives macOS and shared Apple packages via `apps/macos/Package.swift` and `apps/shared/OpenClawKit/Package.swift`.
- XcodeGen defines the iOS app, extensions, watch app, schemes, signing config indirection, and build scripts in `apps/ios/project.yml`.
- Gradle drives Android builds with Kotlin DSL files under `apps/android/`.

## Frameworks And Libraries

- Gateway and media HTTP surfaces use Express (`express`) in files such as `src/media/server.ts`; the dependency list also includes Hono (`hono`) for HTTP-facing surfaces.
- WebSocket control and streaming surfaces use `ws`; gateway public exports are anchored by `src/gateway/server.ts` and implementation under `src/gateway/server/`.
- CLI commands use Commander (`commander`) and terminal UI helpers such as `@clack/prompts`, `chalk`, and local helpers under `src/cli/` and `src/terminal/`.
- Agent runtime depends on Pi packages: `@mariozechner/pi-agent-core`, `@mariozechner/pi-ai`, `@mariozechner/pi-coding-agent`, and `@mariozechner/pi-tui`.
- Channel libraries include `grammy`, `@slack/bolt`, `@slack/web-api`, `@whiskeysockets/baileys`, `@line/bot-sdk`, `@larksuiteoapi/node-sdk`, `@discordjs/voice`, `@microsoft/agents-hosting`, and channel-specific extension dependencies under `extensions/*/package.json`.
- Browser/media/document support includes `playwright-core`, `sharp`, `pdfjs-dist`, `file-type`, `linkedom`, `@mozilla/readability`, `markdown-it`, and `jszip`.
- Schema/config validation uses `zod`, `ajv`, `@sinclair/typebox`, JSON5, and YAML.
- The control UI is a Vite/Lit app in `ui/`, with `lit`, `@lit/context`, `@lit-labs/signals`, `marked`, `dompurify`, and `@noble/ed25519` in `ui/package.json`.
- macOS uses SwiftUI/AppKit-adjacent packages and integrations such as `MenuBarExtraAccess`, `swift-subprocess`, `swift-log`, Sparkle, Peekaboo, `OpenClawKit`, and local `Swabble` via `apps/macos/Package.swift`.
- iOS uses SwiftUI, App Intents, WidgetKit, ActivityKit, WatchKit, share extensions, local network discovery, and shared `OpenClawKit` as configured in `apps/ios/project.yml`.
- Android uses Jetpack Compose, Material 3, Navigation Compose, AndroidX Security Crypto, CameraX, OkHttp, Bouncy Castle, CommonMark, DNSJava, ZXing, Robolectric, JUnit, and Kotest in `apps/android/app/build.gradle.kts`.

## Build Tooling

- Core build is `pnpm build`, which runs `scripts/bundle-a2ui.sh`, `scripts/tsdown-build.mjs`, plugin SDK declaration generation, protocol/artifact copy scripts, and build metadata writers from `package.json`.
- The TypeScript bundler is `tsdown`, configured via `tsdown.config.ts` and invoked through `scripts/tsdown-build.mjs`.
- Type declarations for plugin SDK subpaths are produced by `tsconfig.plugin-sdk.dts.json` and `scripts/write-plugin-sdk-entry-dts.ts`.
- Control UI build is `pnpm ui:build`, which delegates to `scripts/ui.js build` and Vite configuration in `ui/vite.config.ts`.
- Protocol generation scripts are `scripts/protocol-gen.ts` and `scripts/protocol-gen-swift.ts`, with a check target comparing `dist/protocol.schema.json` and `apps/macos/Sources/OpenClawProtocol/GatewayModels.swift`.
- Docker-related builds and smoke environments are represented by `Dockerfile`, `Dockerfile.sandbox`, `Dockerfile.sandbox-browser`, `Dockerfile.sandbox-common`, `docker-compose.yml`, and Dockerfiles under `scripts/docker/` and `scripts/e2e/`.

## Test Tooling

- Vitest is the main TypeScript test runner, with configs `vitest.config.ts`, `vitest.unit.config.ts`, `vitest.gateway.config.ts`, `vitest.channels.config.ts`, `vitest.extensions.config.ts`, `vitest.e2e.config.ts`, `vitest.live.config.ts`, and `vitest.scoped-config.ts`.
- Root `pnpm test` delegates to `scripts/test-parallel.mjs`; targeted scripts include `test:fast`, `test:gateway`, `test:channels`, `test:extensions`, `test:e2e`, `test:live`, and multiple Docker smoke/e2e commands.
- Coverage uses Vitest V8 coverage via `@vitest/coverage-v8` with thresholds in `vitest.config.ts`.
- UI browser tests use Vitest Browser with Playwright Chromium in `ui/vitest.config.ts`.
- iOS test schemes are defined in `apps/ios/project.yml`; Android unit tests run through Gradle `:app:testDebugUnitTest`.
- Swift package tests are defined in `apps/macos/Package.swift` and `apps/shared/OpenClawKit/Package.swift`.

## Lint And Format Tooling

- TypeScript linting uses `oxlint --type-aware` via `pnpm lint`; formatting uses `oxfmt` via `pnpm format`, `pnpm format:check`, and related scripts in `package.json`.
- `pnpm check` chains formatting, TypeScript checks, linting, and custom boundary/security scripts such as `scripts/check-no-raw-channel-fetch.mjs`, `scripts/check-webhook-auth-body-order.mjs`, and `scripts/check-no-monolithic-plugin-sdk-entry-imports.ts`.
- `pnpm tsgo` is referenced by `pnpm check` for TypeScript validation.
- Markdown docs linting uses `markdownlint-cli2` with `.markdownlint-cli2.jsonc`.
- Duplicate/dead-code checks use `jscpd`, `knip.config.ts`, `ts-prune`, and `ts-unused-exports`.
- Swift formatting/linting uses `.swiftformat` and `.swiftlint.yml`; iOS also runs SwiftFormat and SwiftLint as prebuild scripts in `apps/ios/project.yml`.
- Android lint/format uses ktlint and Android lint settings in `apps/android/app/build.gradle.kts`.

## Configuration Files

- Root Node/package configuration is in `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `tsconfig.json`, and `tsconfig.plugin-sdk.dts.json`.
- Build/test/lint configuration includes `tsdown.config.ts`, `vitest*.ts`, `.oxlintrc.json`, `.markdownlint-cli2.jsonc`, `knip.config.ts`, `.swiftformat`, and `.swiftlint.yml`.
- Runtime configuration code is concentrated in `src/config/`, including `src/config/config.ts`, `src/config/schema.ts`, `src/config/paths.ts`, `src/config/types.secrets.ts`, and session config under `src/config/sessions/`.
- Plugin manifests live in `extensions/*/openclaw.plugin.json`, with package manifests in `extensions/*/package.json`.
- Native app manifests include `apps/macos/Package.swift`, `apps/ios/project.yml`, `apps/ios/**/Info.plist`, `apps/android/build.gradle.kts`, and `apps/android/app/build.gradle.kts`.
- CI and automation configuration lives under `.github/workflows/`, `.github/actions/`, `.github/dependabot.yml`, and `.github/codeql/codeql-javascript-typescript.yml`.

## Notable Dependency Boundaries

- Core code exports plugin SDK entrypoints from `package.json` and path aliases in `tsconfig.json`, mapping `openclaw/plugin-sdk` and subpaths to `src/plugin-sdk/*.ts`.
- Extensions are workspace packages under `extensions/*`; plugin-only runtime dependencies belong in extension package manifests rather than root unless core needs them.
- The active plugin system is split across `src/plugins/`, `src/plugin-sdk/`, `src/channels/plugins/`, and extension manifests in `extensions/*/openclaw.plugin.json`.
- Channel adapters are separated between built-in source directories (`src/telegram`, `src/discord`, `src/slack`, `src/signal`, `src/imessage`, `src/line`, `src/web`, `src/whatsapp`) and extension channel packages (`extensions/*`).
- Native apps consume shared Swift libraries from `apps/shared/OpenClawKit/`; macOS and iOS also depend on local `Swabble` through package/path references.
- Generated protocol and UI artifacts are consumed by native and gateway surfaces, so scripts under `scripts/` bridge TypeScript schemas into Swift and build outputs.

## Generated And Build Outputs

- Root build output is `dist/`, including package entrypoints, plugin SDK declarations, protocol schema, build metadata, copied templates, and the control UI output.
- Control UI output goes to `dist/control-ui` as configured in `ui/vite.config.ts`.
- macOS packaging outputs include `dist/OpenClaw.app` and release artifacts from `scripts/package-mac-app.sh`.
- TypeScript declaration output for the plugin SDK is generated from `tsconfig.plugin-sdk.dts.json`.
- A2UI bundle metadata includes `src/canvas-host/a2ui/.bundle.hash`, generated by `pnpm canvas:a2ui:bundle`.
- Test/report artifacts may appear under `coverage/`, `.artifacts/`, app build directories, Swift `.build/`, and Android `build/` directories.
- `node_modules/`, `dist/`, app build products, coverage, and `.artifacts/` are outputs or local installs, not source-of-truth code.
