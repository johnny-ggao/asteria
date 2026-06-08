---
title: External Integrations
focus: tech
generated_on: 2026-05-27
last_mapped_commit: 62a71361a98d87b2b35a45d0f5ab7627eeea0916
---

# External Integrations

## External APIs

- OpenClaw integrates with model APIs, messaging APIs, telephony APIs, Apple/Android platform APIs, gateway WebSocket/HTTP clients, plugin catalogs, and local CLI tools.
- HTTP clients and low-level network surfaces use Node `http`, `https`, `undici`, `https-proxy-agent`, Express, Hono, and `ws` across `src/`, `extensions/`, and `apps/`.
- The gateway server entrypoint is exported from `src/gateway/server.ts`, with implementation under `src/gateway/server/` and protocol definitions under `src/gateway/protocol/`.
- Media is downloaded, stored, served, and cleaned up via `src/media/store.ts`, `src/media/server.ts`, `src/media/host.ts`, and `src/media/fetch.ts`, with SSRF/path controls in `src/infra/net/` and `src/infra/fs-safe.ts`.
- Apple Push Notification support is implemented in `src/infra/push-apns.ts`.
- Tailscale discovery and identity helpers live in `src/infra/tailscale.ts`; TLS helpers live under `src/infra/tls/`.
- Gmail/Pub/Sub automation helpers are present under `src/hooks/gmail-ops.ts` and `src/hooks/gmail-setup-utils.ts`.

## Model Providers

- Provider configuration is normalized and written for the Pi runtime by `src/agents/models-config.ts`, `src/agents/models-config.plan.ts`, `src/agents/models-config.providers.ts`, and `src/agents/models-config.providers.static.ts`.
- Supported/provider-adjacent code includes Anthropic-style APIs, OpenAI-compatible APIs, OpenAI Codex OAuth, Google Gemini/Gemini CLI, Amazon Bedrock, Ollama, OpenRouter, MiniMax, Qwen Portal, Kimi/Moonshot, Mistral, xAI, NVIDIA, Qianfan, Model Studio, BytePlus, Doubao, Together, Hugging Face, vLLM, Venice, Cloudflare AI Gateway, Vercel AI Gateway, Kilocode, Copilot proxy, and custom provider definitions.
- Provider onboarding defaults and API base URLs are centralized in `src/commands/onboard-auth.models.ts`.
- Amazon Bedrock discovery is implemented in `src/agents/bedrock-discovery.ts` and uses `@aws-sdk/client-bedrock`.
- GitHub Copilot token/provider integration is represented by `src/providers/github-copilot-token.ts` and the `extensions/copilot-proxy/` plugin.
- OAuth or hosted-provider auth plugins include `extensions/google-gemini-cli-auth/`, `extensions/minimax-portal-auth/`, and `extensions/qwen-portal-auth/`.
- Model auth profiles, credential state, OAuth refresh, and provider ordering live under `src/agents/auth-profiles/` and `src/agents/auth-profiles.ts`.
- Media understanding provider code is under `src/media-understanding/providers/`; TTS configuration and voice surfaces use `src/tts/` and `extensions/voice-call/src/`.

## Messaging Channels

- Built-in channel order and metadata are defined in `src/channels/registry.ts`: Telegram, WhatsApp, Discord, IRC, Google Chat, Slack, Signal, iMessage, and LINE.
- Built-in channel implementations live under `src/telegram/`, `src/discord/`, `src/slack/`, `src/signal/`, `src/imessage/`, `src/line/`, `src/web/`, `src/whatsapp/`, and shared channel code in `src/channels/`.
- Channel plugin loading, setup, account helpers, pairing, media payloads, message actions, and status surfaces live under `src/channels/plugins/`.
- Extension channel plugins include `extensions/telegram/`, `extensions/discord/`, `extensions/slack/`, `extensions/signal/`, `extensions/imessage/`, `extensions/whatsapp/`, `extensions/line/`, `extensions/irc/`, `extensions/googlechat/`, `extensions/matrix/`, `extensions/mattermost/`, `extensions/msteams/`, `extensions/nextcloud-talk/`, `extensions/nostr/`, `extensions/synology-chat/`, `extensions/twitch/`, `extensions/bluebubbles/`, `extensions/feishu/`, `extensions/zalo/`, `extensions/zalouser/`, and `extensions/tlon/`.
- Channel-specific docs are under `docs/channels/`; generated Chinese docs under `docs/zh-CN/` are not source-of-truth for mapping.
- Discord uses Discord bot APIs, gateway events, threads, components, slash/native commands, voice support, and REST proxy helpers under `src/discord/`.
- Slack uses Socket Mode/Bolt and Web API helpers under `src/slack/`.
- Telegram uses grammY-related dependencies and adapter code under `src/telegram/`.
- WhatsApp uses Baileys and WhatsApp Web style QR/session flows under `src/web/`, `src/whatsapp/`, and `extensions/whatsapp/`.
- Signal integrates through signal-cli/REST-style surfaces under `src/signal/` and `extensions/signal/`.
- iMessage integrates through local macOS/iMessage bridge surfaces under `src/imessage/` and `extensions/imessage/`.

## Plugin And Extension Integrations

- Runtime plugin discovery and activation are implemented in `src/plugins/`, `src/plugins/runtime/`, and `src/channels/plugins/load.ts`.
- Plugin SDK public subpaths are exported from `package.json` and backed by `src/plugin-sdk/*.ts`.
- Extension manifests are `extensions/*/openclaw.plugin.json`; extension packages are `extensions/*/package.json`.
- Provider plugin manifests include `extensions/copilot-proxy/openclaw.plugin.json`, `extensions/google-gemini-cli-auth/openclaw.plugin.json`, `extensions/minimax-portal-auth/openclaw.plugin.json`, and `extensions/qwen-portal-auth/openclaw.plugin.json`.
- Memory plugins include `extensions/memory-core/` and `extensions/memory-lancedb/`.
- Diagnostics/instrumentation plugin code is in `extensions/diagnostics-otel/` and depends on OpenTelemetry packages.
- Tool/workflow plugins include `extensions/acpx/`, `extensions/diffs/`, `extensions/llm-task/`, `extensions/lobster/`, `extensions/open-prose/`, `extensions/phone-control/`, `extensions/talk-voice/`, and `extensions/thread-ownership/`.
- External plugin catalogs can be loaded from configured paths by `src/channels/plugins/catalog.ts`.
- Plugin manifests should keep runtime dependencies local to each extension package when the dependency is not needed by core.

## Auth And Credential Storage

- Runtime config and state paths are resolved by `src/config/paths.ts`; the default mutable state directory is `.openclaw` under the user home unless overridden by environment.
- Main config loading, schema validation, defaults, runtime snapshots, legacy migration, and redaction are handled under `src/config/`.
- Secret references support env, file, and exec providers through `src/config/types.secrets.ts`, `src/secrets/resolve.ts`, `src/secrets/ref-contract.ts`, and `src/secrets/json-pointer.ts`.
- Secret resolution includes provider concurrency limits, file size/time limits, exec timeout/output limits, trusted directory checks, symlink checks, and unresolved-ref failure modes.
- Gateway auth, credentials, probe auth, and token/password flows are under `src/gateway/auth.ts`, `src/gateway/credentials.ts`, `src/gateway/probe-auth.ts`, and related CLI code under `src/cli/daemon-cli/`.
- Agent provider credentials and OAuth/token profiles are stored and managed through `src/agents/auth-profiles.ts` and `src/agents/auth-profiles/`.
- `src/agents/models-config.ts` writes `models.json` into the agent directory with restrictive file permissions and preserves configured SecretRef markers rather than exposing raw values.
- Native app credential storage uses platform mechanisms: iOS keychain-related tests and stores are under `apps/ios/Tests/KeychainStoreTests.swift`, while Android uses AndroidX Security Crypto via `apps/android/app/build.gradle.kts`.
- Docs and test fixtures may show placeholder credential names, but this map intentionally excludes raw credential values.

## Databases, Storage, And Search

- Core durable state is file-backed JSON/JSON5/session storage under the configured state directory, with session helpers in `src/config/sessions.ts` and `src/config/sessions/`.
- Legacy state migration and session migration code is in `src/infra/state-migrations.ts` and `src/infra/state-migrations.fs.ts`.
- Agent session and auth-profile files live under agent directories resolved by `src/agents/agent-paths.ts` and `src/agents/auth-profiles/paths.ts`.
- Media files are stored under the configured media directory by `src/media/store.ts` and served through `src/media/server.ts` with TTL and size limits.
- Memory search core code is represented by `src/agents/memory-search.ts`, `extensions/memory-core/`, and `extensions/memory-lancedb/`.
- `extensions/memory-lancedb/package.json` depends on LanceDB and OpenAI for vector storage/embedding workflows.
- Root dependencies include `sqlite-vec`, indicating local vector/search support for memory or retrieval-oriented features.
- Channel and integration caches are mostly in-memory maps or filesystem stores, for example directory caches under `src/infra/outbound/` and conversation/call stores in extension directories.
- Voice-call call records are stored as JSONL under paths managed by `extensions/voice-call/src/manager/store.ts`.

## Native And Mobile Integrations

- macOS is a SwiftPM menu bar app and CLI bridge in `apps/macos/`, with products `OpenClaw`, `openclaw-mac`, `OpenClawIPC`, and `OpenClawDiscovery` defined in `apps/macos/Package.swift`.
- macOS integrates Sparkle for updates, Peekaboo for automation/screen capabilities, Swift Subprocess for process management, and Bonjour/discovery through shared libraries.
- iOS is defined by `apps/ios/project.yml` and includes an app target, share extension, ActivityKit widget, watch app, watch extension, App Intents, background modes, local network discovery, camera, location, microphone, motion, photo library, and speech recognition permissions.
- Shared Apple protocol/UI/runtime code lives under `apps/shared/OpenClawKit/`, with products `OpenClawProtocol`, `OpenClawKit`, and `OpenClawChatUI`.
- Android is a Kotlin/Compose app under `apps/android/`; integrations include Android WebKit, Security Crypto, CameraX, ZXing QR scanning, DNS-SD via DNSJava, OkHttp networking, and release signing through local Gradle properties.
- Native protocol generation bridges TypeScript gateway protocol into Swift via `scripts/protocol-gen.ts`, `scripts/protocol-gen-swift.ts`, and generated Swift files under `apps/macos/Sources/OpenClawProtocol/`.

## Webhooks And Network Protocols

- Gateway control uses WebSockets (`ws`) and HTTP/Express/Hono surfaces under `src/gateway/`, `src/browser/`, `src/media/`, `src/channels/web/`, and extension monitors.
- Messaging webhook receivers include Google Chat (`extensions/googlechat/`), LINE (`src/line/`, `extensions/line/`), Microsoft Teams (`extensions/msteams/`), Mattermost slash/action callbacks (`extensions/mattermost/`), Synology Chat (`extensions/synology-chat/`), Feishu (`extensions/feishu/`), Zalo (`extensions/zalo/`, `extensions/zalouser/`), and voice-call provider webhooks (`extensions/voice-call/`).
- Socket or streaming integrations include Slack Socket Mode, Mattermost WebSocket events, Matrix sync/crypto, Discord gateway events, Nostr relay subscriptions, Twitch chat, voice media streams, and gateway client WebSockets.
- Telephony integrations in `extensions/voice-call/` cover Twilio, Telnyx, Plivo, ngrok tunneling, WebSocket media streams, OpenAI Realtime STT, TTS providers, and call lifecycle persistence.
- Local network discovery uses Bonjour/mDNS style dependencies such as `@homebridge/ciao`, native discovery code in `apps/shared/OpenClawKit/`, and Android DNS-SD support via DNSJava.
- Docker/sandbox protocol boundaries are represented by `Dockerfile.sandbox`, `Dockerfile.sandbox-browser`, `Dockerfile.sandbox-common`, `src/agents/sandbox/`, and `src/agents/bash-tools.*`.
- ACP integration code lives under `src/acp/`, `src/agents/acp-spawn.ts`, `extensions/acpx/`, and related CLI/test files.
