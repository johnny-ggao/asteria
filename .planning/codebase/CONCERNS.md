---
title: OpenClaw Concerns Map
focus: concerns
generated_on: 2026-05-27
last_mapped_commit: 62a71361a98d87b2b35a45d0f5ab7627eeea0916
---

# OpenClaw Concerns Map

This map summarizes technical debt, fragile areas, security-sensitive surfaces, performance risks, and testing risks found by repository filesystem scans on 2026-05-27. Evidence comes from path/size scans, keyword scans, package scripts, existing docs, and recent git history.

## High-churn Subsystems

Recent history over the last six months shows the highest churn around gateway, config, agents, auto-reply, Telegram, Discord, docs, and native app surfaces. The top changed files included `src/gateway/server.ts`, `src/auto-reply/reply.ts`, `src/config/zod-schema.ts`, `src/telegram/bot.ts`, `src/agents/pi-embedded-runner.ts`, `src/agents/pi-tools.ts`, `src/agents/pi-embedded-runner/run/attempt.ts`, `src/cli/program.ts`, `src/config/schema.ts`, `docs/gateway/configuration.md`, and `docs/docs.json`.

Directory density also points to complexity hotspots: `src/agents` has 541 files, `src/infra` has 308, `src/commands` has 296, `src/gateway` has 240, `apps/macos/Sources/OpenClaw` has 225, `src/config` has 206, and `src/auto-reply/reply` has 187. These areas should be treated as shared ownership zones when refactoring.

Gateway code is both high-churn and security-sensitive. The connection/auth path spans `src/gateway/server.impl.ts`, `src/gateway/server-http.ts`, `src/gateway/server/ws-connection/message-handler.ts`, `src/gateway/server/ws-connection/connect-policy.ts`, `src/gateway/net.ts`, and `src/gateway/origin-check.test.ts`.

Agent runtime code is both high-churn and large. The embedded Pi runner and execution orchestration are concentrated in `src/agents/pi-embedded-runner/run/attempt.ts`, `src/agents/pi-embedded-runner/run.ts`, `src/agents/pi-embedded-runner/compact.ts`, `src/commands/agent.ts`, `src/agents/model-fallback.ts`, and `src/agents/models-config.ts`.

Channel behavior is spread across built-ins and extensions. Refactors touching allowlists, pairing, mention gating, session routing, delivery, or command gating must consider `src/channels`, `src/telegram`, `src/discord`, `src/slack`, `src/signal`, `src/imessage`, `src/web`, and channel packages under `extensions/*`.

## Large Files and Module Size

Large source files increase review risk and make local reasoning harder. Notable examples above 1,500 lines include `src/agents/pi-embedded-runner/run/attempt.ts` at 2,392 lines, `src/agents/tools/web-search.ts` at 2,222, `src/memory/qmd-manager.ts` at 2,098, `src/commands/doctor-config-flow.ts` at 1,977, `extensions/mattermost/src/mattermost/monitor.ts` at 1,954, `extensions/tlon/src/monitor/index.ts` at 1,925, `src/discord/monitor/native-command.ts` at 1,849, `src/discord/monitor/agent-components.ts` at 1,795, `extensions/zalouser/src/zalo-js.ts` at 1,648, and `src/telegram/bot-handlers.ts` at 1,632.

Native app state files are also large: `apps/ios/Sources/Model/NodeAppModel.swift` is 2,975 lines, `apps/ios/Sources/Voice/TalkModeManager.swift` is 2,200, `apps/android/app/src/main/java/ai/openclaw/app/voice/TalkModeManager.kt` is 1,808, `apps/android/app/src/main/java/ai/openclaw/app/ui/OnboardingFlow.kt` is 1,623, and `apps/macos/Sources/OpenClaw/MenuSessionsInjector.swift` is 1,240.

Generated protocol models are intentionally huge: `apps/shared/OpenClawKit/Sources/OpenClawProtocol/GatewayModels.swift` and `apps/macos/Sources/OpenClawProtocol/GatewayModels.swift` are both 3,583 lines. Changes to gateway protocol schemas can create large native diffs and should use `pnpm protocol:gen:swift` rather than hand edits.

The repo has a `check:loc` script in `package.json`, but the scan found many files above 1,000 lines. Treat the LOC check as a pressure signal rather than proof that all large modules are currently gated.

## TODO, FIXME, Legacy, and Flaky Patterns

Keyword scans show many legitimate legacy compatibility paths. Examples include legacy bridge/node docs in `docs/gateway/bridge-protocol.md`, legacy channel aliases in `docs/channels/discord.md`, `docs/channels/slack.md`, `docs/channels/telegram.md`, and migration logic in `src/infra/state-migrations.ts`.

Some docs explicitly mark platform fragility. `docs/channels/bluebubbles.md` documents group icon updates as flaky on macOS 26 Tahoe, which maps to the BlueBubbles extension path `extensions/bluebubbles/src/monitor-processing.ts` and tests such as `extensions/bluebubbles/src/monitor.test.ts`.

The gateway and channel code carries race-condition handling comments in places like `src/gateway/server/readiness.ts`, `src/discord/monitor/native-command.ts`, and `src/cli/ports.test.ts`. This suggests startup/readiness, interaction expiry, and port binding are known fragile areas.

The docs contain many deprecated or legacy config aliases. That compatibility surface is useful for users but increases migration risk in `src/config/io.ts`, `src/config/zod-schema.ts`, `src/config/schema.ts`, `src/infra/state-migrations.ts`, and channel-specific config resolvers.

## Security-sensitive Surfaces

`SECURITY.md` makes the trust model explicit: OpenClaw is not a multi-tenant gateway; authenticated gateway callers are trusted operators; session IDs are routing controls, not authorization boundaries; sandbox mode defaults to off; plugins are trusted computing base. Security investigations should evaluate boundary bypasses against that model before classifying issues.

Gateway exposure is a primary risk. `SECURITY.md` recommends loopback-only gateway binding and warns against direct public exposure. Relevant implementation and validation paths include `src/gateway/net.ts`, `src/gateway/server-http.ts`, `src/gateway/server-ws-runtime.ts`, `src/gateway/server/ws-connection/message-handler.ts`, and `src/gateway/server/ws-connection/connect-policy.ts`.

Control UI and canvas hosting are sensitive because they share gateway HTTP surface. Relevant paths include `src/gateway/control-ui.ts`, `src/gateway/control-ui-routing.ts`, `src/infra/control-ui-assets.ts`, `src/canvas-host/server.ts`, `src/canvas-host/a2ui.ts`, and `ui/src/ui/gateway.ts`.

Exec approvals and command execution are guardrails, not full security boundaries. Risky paths include `src/infra/exec-approvals.ts`, `src/infra/exec-approvals-analysis.ts`, `src/infra/system-run-approval-binding.ts`, `src/agents/bash-tools.exec.ts`, `src/node-host/invoke-system-run.test.ts`, and sandbox logic under `src/agents/sandbox`.

Path safety and archive/media handling deserve continued attention. Existing hardening lives in `src/infra/fs-safe.ts`, `src/infra/boundary-path.ts`, `src/infra/archive.ts`, `src/infra/archive-path.ts`, `src/media/store.ts`, `src/media/server.ts`, and `src/media/fetch.ts`.

SSRF and remote fetch protections are security-critical because model/tool workflows may fetch external URLs. Relevant paths include `src/infra/net/fetch-guard.ts`, `src/infra/net/ssrf.ts`, `src/infra/net/ssrf.pinning.test.ts`, `src/infra/net/fetch-guard.ssrf.test.ts`, and `src/agents/tools/web-search.ts`.

Webhook and signature verification spans many channels and extensions. Relevant paths include `extensions/voice-call/src/webhook.ts`, `extensions/voice-call/src/media-stream.ts`, `extensions/mattermost/src/mattermost/monitor.ts`, `extensions/line/src/channel.ts`, `extensions/zalo/src`, `extensions/googlechat/src`, `src/slack`, and `src/telegram`.

Plugin loading and plugin SDK boundaries are part of the trusted computing base. Review-sensitive paths include `src/plugins/loader.ts`, `src/plugins/registry.ts`, `src/plugins/runtime/index.ts`, `src/plugin-sdk/index.ts`, `src/channels/plugins/types.plugin.ts`, and extension package entrypoints under `extensions/*/index.ts`.

Browser automation includes explicit evaluate-like behavior and Chrome profile attachment. Risky paths include `src/browser/pw-tools-core.interactions.ts`, `src/browser/chrome.ts`, `src/browser/cdp.ts`, `src/browser/server.ts`, `src/browser/control-auth.ts`, and `src/browser/bridge-server.ts`.

## Config and Credential Handling Risks

Credentials and SecretRefs are spread across config, CLI, gateway snapshots, plugins, and channel docs. Core paths include `src/secrets/runtime.ts`, `src/secrets/resolve.ts`, `src/secrets/runtime-config-collectors-channels.ts`, `src/cli/secrets-cli.ts`, `src/cli/command-secret-gateway.ts`, `src/config/io.ts`, and `src/config/redact-snapshot.test.ts`.

Secret file safety is explicitly tested in `src/infra/secret-file.test.ts`, including size and symlink rejection. Similar constraints should be preserved in channel token-file code such as Zalo, LINE, Slack, Discord, and Voice Call provider configs.

Gateway auth/token drift and remote/local credential fallback are easy to regress. Evidence paths include `src/cli/daemon-cli/gateway-token-drift.test.ts`, `src/gateway/server/ws-connection/auth-context.ts`, `src/gateway/server/ws-connection/message-handler.ts`, `src/gateway/client.ts`, and `src/cli/gateway-rpc.ts`.

Docs intentionally show placeholder tokens and credential fields. Be careful not to replace examples in `docs/channels/*.md` or tests with real values; this repo also has `.detect-secrets.cfg` and `.secrets.baseline` per `SECURITY.md`.

## Performance and Reliability Concerns

`package.json` shows `pnpm test` delegates to `scripts/test-parallel.mjs`, with special handling for expensive suites. The same file exposes full test modes such as `test:all`, `test:live`, `test:docker:all`, install smoke tests, e2e tests, gateway tests, channel tests, and extension tests.

Live and Docker tests are intentionally expensive. `package.json` has `test:live`, `test:docker:live-models`, `test:docker:live-gateway`, `test:docker:onboard`, `test:docker:gateway-network`, `test:docker:plugins`, and `test:install:smoke`; scripts such as `scripts/test-live-models-docker.sh`, `scripts/test-live-gateway-models-docker.sh`, and `scripts/e2e/onboard-docker.sh` rely on Docker and environment configuration.

Coverage thresholds in `vitest.config.ts` apply only to files actually exercised (`all: false`) and include only `./src/**/*.ts`, while many high-risk areas are excluded from coverage thresholds: `src/cli/**`, `src/commands/**`, `src/acp/**`, `src/agents/**`, `src/channels/**`, `src/gateway/**`, `src/media-understanding/**`, `src/node-host/**`, and `src/plugins/**`. This is a practical setup but means coverage percentages are not a full quality signal for the highest-risk code.

Tests are numerous in core but thinner by count in extensions and native code. A path-grouped scan found about 1,952 test files under `src`, 274 under `extensions`, 181 under `apps`, and 51 under `ui`.

Memory pressure is a known test concern in repo instructions. When broad Vitest runs are unstable, use `OPENCLAW_TEST_PROFILE=low OPENCLAW_TEST_SERIAL_GATEWAY=1 pnpm test` before concluding a failure is semantic.

Long-running agent and gateway tests are present, including `src/gateway/gateway-models.profiles.live.test.ts`, `src/gateway/gateway-cli-backend.live.test.ts`, `src/agents/pi-embedded-runner.run-embedded-pi-agent.auth-profile-rotation.e2e.test.ts`, and `src/auto-reply/reply/agent-runner.runreplyagent.e2e.test.ts`. Changes to model fallback, auth profiles, or reply dispatch may require targeted live/e2e follow-up beyond unit tests.

## Generated Artifact and Build Risks

Build and generation scripts in `package.json` run many post-build copy and metadata steps: `scripts/tsdown-build.mjs`, `scripts/copy-plugin-sdk-root-alias.mjs`, `scripts/write-plugin-sdk-entry-dts.ts`, `scripts/canvas-a2ui-copy.ts`, `scripts/copy-hook-metadata.ts`, `scripts/copy-export-html-templates.ts`, `scripts/write-build-info.ts`, `scripts/write-cli-startup-metadata.ts`, and `scripts/write-cli-compat.ts`.

Protocol generation is a multi-surface risk. `package.json` exposes `protocol:gen` and `protocol:gen:swift`; `scripts/protocol-gen-swift.ts` writes generated Swift models; `docs/gateway/protocol.md` documents generated schemas and models.

A2UI bundling depends on `vendor/a2ui/renderers/lit` and writes `src/canvas-host/a2ui/a2ui.bundle.js` plus `src/canvas-host/a2ui/.bundle.hash` through `scripts/bundle-a2ui.sh`. Docker builds may keep prebuilt bundles when vendor sources are missing, so bundle drift can be subtle.

Docs translation assets are generated. `docs/zh-CN/**` should not be edited unless explicitly requested; the pipeline uses `scripts/docs-i18n`, `docs/.i18n/glossary.zh-CN.json`, and `docs/.i18n/zh-CN.tm.jsonl`.

Vendored/minified assets such as `extensions/diffs/assets/viewer-runtime.js`, `src/auto-reply/reply/export-html/vendor/highlight.min.js`, and `src/auto-reply/reply/export-html/template.js` should be treated as generated or vendor-adjacent, with review focused on source/generation provenance.

## Native, Mobile, and Release Risks

Versioning is scattered across `package.json`, Android Gradle, iOS Info.plists, macOS Info.plists, docs, and release examples. The repo instructions explicitly warn that "Bump version everywhere" has a defined list and excludes `appcast.xml` unless cutting a macOS Sparkle release.

macOS release and update paths are sensitive. Relevant scripts and docs include `scripts/package-mac-app.sh`, `scripts/package-mac-dist.sh`, `scripts/create-dmg.sh`, `scripts/make_appcast.sh`, `scripts/notarize-mac-artifact.sh`, `docs/reference/RELEASING.md`, and `docs/platforms/mac/release.md`.

iOS signing and build generation is script-driven through `scripts/ios-configure-signing.sh`, `scripts/ios-write-version-xcconfig.sh`, `scripts/ios-beta-prepare.sh`, and package scripts like `ios:build`, `ios:gen`, and `ios:run`. Generated `.xcconfig` files should not be hand-maintained.

Android build output exists in the working tree under `apps/android/app/build/`, and the scan saw generated Gradle intermediary files there. Treat that tree as build output; avoid deriving codebase concerns from it or committing accidental generated churn.

Mobile gateway protocol changes require checking native clients. Representative high-risk paths are `apps/ios/Sources/Gateway/GatewayConnectionController.swift`, `apps/ios/Sources/Model/NodeAppModel.swift`, `apps/android/app/src/main/java/ai/openclaw/app/gateway/GatewaySession.kt`, `apps/android/app/src/main/java/ai/openclaw/app/node/InvokeDispatcher.kt`, and shared Swift protocol models under `apps/shared/OpenClawKit/Sources/OpenClawProtocol`.

## Recommended Next Investigations

Map gateway auth and connection policy end-to-end from `src/gateway/net.ts` through `src/gateway/server/ws-connection/connect-policy.ts`, `src/gateway/server/ws-connection/auth-context.ts`, and `src/gateway/server/ws-connection/message-handler.ts`.

Map exec/tool execution boundaries across `src/agents/bash-tools.exec.ts`, `src/infra/exec-approvals.ts`, `src/infra/system-run-approval-binding.ts`, `src/agents/sandbox`, and `src/node-host`.

Map channel policy consistency across `src/channels`, `src/routing/session-key.ts`, `src/telegram`, `src/discord`, `src/slack`, `src/web`, and extension channel packages under `extensions/*`.

Map SecretRef resolution and redaction from `src/config/io.ts` through `src/secrets/runtime.ts`, `src/cli/command-secret-gateway.ts`, gateway `secrets.resolve`, and channel/plugin credential collectors.

Map generated artifacts and release gates: `pnpm protocol:check`, `pnpm canvas:a2ui:bundle`, `pnpm release:check`, `scripts/release-check.ts`, `scripts/package-mac-app.sh`, and docs in `docs/reference/RELEASING.md`.

Map native protocol drift by comparing schema changes under `src/gateway/protocol/schema/` with generated Swift models and mobile gateway/session controllers.

Map coverage blind spots for high-risk excluded areas in `vitest.config.ts`, especially `src/gateway`, `src/agents`, `src/channels`, `src/plugins`, and `src/commands`.
