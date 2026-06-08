---
title: "Codebase Conventions"
focus: "quality"
generated_on: 2026-05-27
last_mapped_commit: 62a71361a98d87b2b35a45d0f5ab7627eeea0916
---

# Codebase Conventions

## TypeScript Style

- Core code is TypeScript ESM. `package.json` sets `"type": "module"`, and `tsconfig.json` uses `module: "NodeNext"`, `moduleResolution: "NodeNext"`, `target: "es2023"`, and `strict: true`.
- Local TypeScript imports generally use runtime `.js` specifiers, while TypeScript resolves them through NodeNext. Examples include `src/cli/deps.ts`, `src/cli/progress.ts`, and `src/terminal/table.ts`.
- Prefer strict types and local domain types over `any`. `.oxlintrc.json` makes `typescript/no-explicit-any` an error; rare exceptions are narrowly annotated with `oxlint-disable-next-line`, as in `test/setup.ts` and `src/test-utils/vitest-mock-fn.ts`.
- Keep helpers small and extracted when behavior grows. The repo uses focused modules such as `src/cli/outbound-send-mapping.ts`, `src/terminal/table.ts`, and `src/terminal/progress-line.js` instead of large command files owning shared behavior.
- Avoid prototype mutation for behavior sharing. Tests should use per-instance stubs or dependency injection unless a test explicitly documents a prototype-level reason.

## Imports And Lazy Boundaries

- Lazy production imports should be deliberate boundaries, not mixed static and dynamic imports of the same dependency in the same production path.
- The preferred pattern is a dedicated `*.runtime.ts` wrapper that is dynamically imported by callers. `src/cli/deps.ts` is the clearest example: it lazy-loads channel sender wrappers such as `src/cli/deps-send-whatsapp.runtime.ts` and caches each promise.
- CLI command registration also uses lazy route boundaries to reduce startup cost. See `src/cli/program/command-registry.ts`, `src/cli/program/register.subclis.ts`, and `src/cli/program/routes.ts`.
- After edits around lazy loading or module boundaries, run `pnpm build` and check for `[INEFFECTIVE_DYNAMIC_IMPORT]` warnings from the tsdown build path in `scripts/tsdown-build.mjs`.
- Tests often use dynamic imports after mocks or env setup to control module initialization order, for example `src/media/store.test.ts`, `src/gateway/server.auth.default-token.suite.ts`, and `src/cli/update-cli.test.ts`.

## CLI Dependency Injection

- CLI dependency injection centers on `src/cli/deps.ts`. `createDefaultDeps()` returns a `CliDeps` object with lazy channel senders, and `createOutboundSendDeps()` adapts that object through `src/cli/outbound-send-mapping.ts`.
- Command registration should request dependencies at the action boundary rather than importing heavyweight channel implementations at module load. `src/cli/program/register.agent.ts` shows this pattern by calling `createDefaultDeps()` inside command handling.
- Tests commonly mock `createDefaultDeps()` or inject command helpers directly. See `src/cli/program/register.agent.test.ts`, `src/cli/program/message/helpers.test.ts`, and `src/cli/deps.test.ts`.
- New CLI surfaces should follow existing Commander registration and route patterns under `src/cli/program/`, with command implementation kept in `src/cli/` or `src/commands/` as appropriate.

## Formatting And Linting

- `pnpm check` is the primary quality gate. In `package.json` it composes Swift policy generation checks, `pnpm format:check`, `pnpm tsgo`, `pnpm lint`, and several repo-specific boundary linters.
- Oxfmt is the formatter. `.oxfmtrc.jsonc` sets two-space indentation, import sorting, and package script sorting, while ignoring generated or external-heavy areas such as `apps/`, `dist/`, `vendor/`, and bundled assets.
- Oxlint is the TypeScript/JavaScript linter. `.oxlintrc.json` enables `unicorn`, `typescript`, and `oxc` plugins with correctness, perf, and suspicious categories as errors.
- Repo-specific lint scripts enforce architecture rules, including `scripts/check-channel-agnostic-boundaries.mjs`, `scripts/check-no-raw-channel-fetch.mjs`, `scripts/check-no-monolithic-plugin-sdk-entry-imports.ts`, and `scripts/check-webhook-auth-body-order.mjs`.
- Use `pnpm format:fix` for mechanical TS/JS/Markdown formatting and `pnpm format:swift` for Swift sources under `apps/macos/`, `apps/ios/`, and `apps/shared/OpenClawKit/`.

## Docs Conventions

- Docs live under `docs/` and are Mintlify-oriented. `docs/docs.json` defines the docs site structure.
- Internal docs links in `docs/**/*.md` should be root-relative and omit `.md` or `.mdx`, for example `[Config](/configuration)` or `[Hooks](/configuration#hooks)`.
- README links should stay absolute so they work on GitHub, for example `https://docs.openclaw.ai/...`.
- Avoid personal hostnames, device names, and local paths in docs. Use placeholders like `user@gateway-host` and generic gateway host language.
- `docs/zh-CN/**` is generated and should not be edited unless explicitly requested; English docs are the source for translation.
- For docs, UI copy, and picker lists, order services/providers alphabetically unless the text is describing runtime behavior or execution order.

## Extension Dependency Conventions

- Extensions are workspace packages under `extensions/*` with their own `package.json`; extension-only runtime dependencies belong there, not in root `package.json`.
- Runtime plugin installs run `npm install --omit=dev` in the plugin directory, so true runtime packages must be in `dependencies`. Examples include `extensions/matrix/package.json`, `extensions/msteams/package.json`, and `extensions/zalo/package.json`.
- Avoid `workspace:*` in extension `dependencies`; npm plugin installs cannot resolve it. Put `openclaw` in `peerDependencies` or `devDependencies` when needed, as seen in `extensions/googlechat/package.json` and `extensions/memory-core/package.json`.
- Extension manifests use the `openclaw` field to declare entrypoints, channel metadata, install metadata, and release check allowlists. See `extensions/bluebubbles/package.json`, `extensions/feishu/package.json`, and `extensions/zalouser/package.json`.
- When adding channels or extension surfaces, update code, docs, app settings, and label metadata together so provider lists stay aligned.

## Native App State Management

- SwiftUI code should prefer Observation framework types (`@Observable`, `@Bindable`) over new `ObservableObject` or `@StateObject` usage when touching related code.
- Current examples include `apps/ios/Sources/Gateway/GatewayConnectionController.swift`, `apps/ios/Sources/Model/NodeAppModel.swift`, `apps/ios/Sources/Voice/TalkModeManager.swift`, and `apps/ios/WatchExtension/Sources/WatchInboxStore.swift`.
- macOS and iOS formatting/linting are separate from Oxfmt: use `.swiftformat`, `.swiftlint.yml`, and app-specific configs such as `apps/ios/.swiftlint.yml`.
- Android Kotlin conventions are enforced through Gradle ktlint tasks in `apps/android/README.md` and scripts in `package.json`.

## Error Handling And Runtime Output

- Gateway/auth-style internals frequently use structured result objects for expected denials. `src/gateway/auth.ts` returns `{ ok: false, reason: ... }` for authorization outcomes.
- Programmer/configuration failures use typed or plain `Error` throws with specific messages. Examples include `src/gateway/server-runtime-config.ts`, `src/gateway/openai-http.ts`, and `src/cli/update-cli/shared.ts`.
- CLI code should write through runtime abstractions (`defaultRuntime.log`, `runtime.error`) and terminal helpers rather than scattered raw output. `src/cli/program/config-guard.ts` and `src/commands/channels/list.ts` show this shape.
- Use the shared terminal theme and palette for colored output. `docs/cli/index.md` documents the palette, and `src/terminal/palette.ts` / `src/terminal/theme.ts` are the source of truth.
- Status tables should use ANSI-safe table rendering from `src/terminal/table.ts`; examples include `src/cli/hooks-cli.ts`, `src/cli/devices-cli.ts`, `src/cli/plugins-cli.ts`, and `src/cli/update-cli/status.ts`.
- Long-running CLI work should use `src/cli/progress.ts` (`withProgress`, `withProgressTotals`, `createCliProgress`) rather than hand-rolled spinners. It supports OSC progress, clack spinners, line fallback, and log fallback for non-TTY streams.
- JSON or plain output modes should suppress styling/progress where supported. `docs/cli/index.md` and `docs/cli/gateway.md` call out this behavior for CLI consumers.
