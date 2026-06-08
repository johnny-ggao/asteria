---
title: "Testing Patterns"
focus: "quality"
generated_on: 2026-05-27
last_mapped_commit: 62a71361a98d87b2b35a45d0f5ab7627eeea0916
---

# Testing Patterns

## Vitest Configuration

- The base Vitest config is `vitest.config.ts`. It aliases `openclaw/plugin-sdk` subpaths to `src/plugin-sdk/*.ts`, sets `testTimeout: 120_000`, uses `pool: "forks"`, restores stubbed env/globals, and includes `src/**/*.test.ts`, `extensions/**/*.test.ts`, selected `test/**/*.test.ts`, and selected `ui/src` tests.
- Base config excludes generated/build/vendor surfaces, macOS app build output, live tests, and e2e tests: `dist/**`, `apps/macos/**`, `**/*.live.test.ts`, and `**/*.e2e.test.ts`.
- Scoped configs reuse the base: `vitest.scoped-config.ts` builds include-only configs for `vitest.gateway.config.ts` and `vitest.extensions.config.ts`.
- Channel tests have their own filter in `vitest.channels.config.ts`, covering `src/telegram/**`, `src/discord/**`, `src/web/**`, `src/browser/**`, and `src/line/**`, while excluding gateway and extensions.
- `vitest.unit.config.ts` excludes gateway, extensions, channel-heavy, agent-heavy, and command-heavy areas for the fast unit lane.
- `vitest.e2e.config.ts` includes `test/**/*.e2e.test.ts` and `src/**/*.e2e.test.ts`, keeps process forks for deterministic isolation, defaults to one local worker, and accepts `OPENCLAW_E2E_WORKERS` / `OPENCLAW_E2E_VERBOSE`.
- `vitest.live.config.ts` includes `src/**/*.live.test.ts`, removes the live-test exclusion, and forces `maxWorkers: 1`.

## Test Naming And Location

- Tests are mostly colocated with source as `*.test.ts`, for example `src/terminal/table.test.ts`, `src/cli/deps.test.ts`, and `src/media/store.test.ts`.
- End-to-end tests use `*.e2e.test.ts`, for example `src/telegram/bot.media.downloads-media-file-path-no-file-download.e2e.test.ts` and `src/plugins/wired-hooks-after-tool-call.e2e.test.ts`.
- Live tests use `*.live.test.ts` and are opt-in through `vitest.live.config.ts`.
- Shared harnesses are explicit and usually named `*.test-harness.ts` or `test-helpers.*.ts`, for example `src/web/monitor-inbox.test-harness.ts`, `src/telegram/bot.media.test-utils.ts`, and `src/gateway/test-helpers.server.ts`.
- Test utilities live in `src/test-utils/` and `test/`, including `src/test-utils/env.ts`, `src/test-utils/temp-home.ts`, and `test/setup.ts`.

## Targeted Commands

- Single file: `pnpm exec vitest run path/to/file.test.ts`.
- Single name pattern: `pnpm exec vitest run -t "test name pattern"`.
- Specific scoped config: `pnpm exec vitest run --config vitest.gateway.config.ts src/gateway/client.test.ts`.
- Watch a file: `pnpm exec vitest path/to/file.test.ts`.
- Fast unit lane: `pnpm test:fast` or `vitest run --config vitest.unit.config.ts`.
- Gateway lane: `pnpm test:gateway`.
- Channel lane: `pnpm test:channels`.
- Extension lane: `pnpm test:extensions`.
- Full orchestrated local suite: `pnpm test`, which runs `scripts/test-parallel.mjs`.

## Coverage Profile

- Coverage uses V8 via `@vitest/coverage-v8`, configured in `vitest.config.ts`.
- `pnpm test:coverage` runs `vitest run --config vitest.unit.config.ts --coverage`.
- Thresholds are `lines: 70`, `functions: 70`, `branches: 55`, and `statements: 70`.
- Coverage has `all: false` and includes only `./src/**/*.ts` that tests exercise, keeping the metric focused instead of forcing large untested integration surfaces into the denominator.
- Coverage explicitly excludes workspace apps/packages and integration-heavy areas such as `extensions/**`, `apps/**`, `ui/**`, `src/cli/**`, `src/commands/**`, `src/gateway/**`, `src/agents/**`, channel directories, and selected entrypoints.

## Parallel Test Orchestration

- `pnpm test` delegates to `scripts/test-parallel.mjs`, not a single Vitest command.
- The script splits a fast unit lane from an isolated lane for setup-heavy or high-contention files such as `src/plugins/loader.test.ts`, `src/process/supervisor/supervisor.test.ts`, `src/config/schema.test.ts`, `src/cli/update-cli.test.ts`, and `src/agents/pi-embedded-runner.test.ts`.
- It can optionally include gateway and extensions lanes with `OPENCLAW_TEST_INCLUDE_GATEWAY=1` and `OPENCLAW_TEST_INCLUDE_EXTENSIONS=1`.
- It supports profiles through `OPENCLAW_TEST_PROFILE=low|normal|max|serial`, worker override through `OPENCLAW_TEST_WORKERS`, sharding through `OPENCLAW_TEST_SHARDS` / `OPENCLAW_TEST_SHARD_INDEX`, and vm-fork control through `OPENCLAW_TEST_VM_FORKS=0|1`.
- Gateway tests stay on process forks by default because they are sensitive to global state and env stubs.
- For memory-constrained local runs, the documented fallback is `OPENCLAW_TEST_PROFILE=low OPENCLAW_TEST_SERIAL_GATEWAY=1 pnpm test`.

## E2E, Live, Docker, And Install Tests

- E2E: `pnpm test:e2e` runs `vitest.e2e.config.ts`. It covers gateway and multi-instance flows; `docs/reference/test.md` mentions WebSocket, HTTP, and node-pairing smoke coverage.
- Live provider tests: `pnpm test:live` sets `OPENCLAW_LIVE_TEST=1 CLAWDBOT_LIVE_TEST=1` and uses `vitest.live.config.ts`. Some docs and legacy tests also mention provider-specific `LIVE=1` or keys.
- Docker tests are scripted in `package.json`: `pnpm test:docker:live-models`, `pnpm test:docker:live-gateway`, `pnpm test:docker:onboard`, `pnpm test:docker:gateway-network`, `pnpm test:docker:qr`, `pnpm test:docker:doctor-switch`, `pnpm test:docker:plugins`, and `pnpm test:docker:cleanup`.
- Install smoke tests include `pnpm test:install:smoke`, `pnpm test:install:e2e`, and model-specific install e2e scripts for Anthropic/OpenAI.
- Android integration has `pnpm android:test:integration`, which runs `OPENCLAW_LIVE_TEST=1 OPENCLAW_LIVE_ANDROID_NODE=1 vitest run --config vitest.live.config.ts src/gateway/android-node.capabilities.live.test.ts`.

## Mobile And Native Tests

- Android unit tests run with `pnpm android:test` or `cd apps/android && ./gradlew :app:testDebugUnitTest`; build/lint tasks are documented in `apps/android/README.md`.
- Android connected benchmark tests use `./gradlew :benchmark:connectedDebugAndroidTest`; device scripts under `apps/android/scripts/` require a connected `adb` device.
- iOS manual development prefers a connected iPhone, documented in `apps/ios/README.md`. Root scripts include `pnpm ios:build`, `pnpm ios:run`, and `pnpm ios:open`.
- macOS CI runs TypeScript tests, Swift lint, `swift build --package-path apps/macos --configuration release`, and `swift test --package-path apps/macos --parallel --enable-code-coverage --show-codecov-path` in `.github/workflows/ci.yml`.
- Android CI runs `./gradlew --no-daemon :app:testDebugUnitTest` and `./gradlew --no-daemon :app:assembleDebug` under `apps/android`, also in `.github/workflows/ci.yml`.
- The iOS CI job is currently disabled with `if: false`, but its workflow block shows simulator selection, `xcodebuild test`, and a 43% iOS coverage gate.

## Mocking And Stubbing Patterns

- `test/setup.ts` is global setup. It mocks `@mariozechner/pi-ai` OAuth helpers, sets `process.env.VITEST = "true"`, creates an isolated test home, installs the warning filter, and registers stub channel plugins.
- The base Vitest config has `unstubEnvs: true` and `unstubGlobals: true` because many suites use `vi.stubEnv(...)` and need cleanup under forked workers.
- `test/setup.ts` resets the active plugin registry after each test and restores real timers when leaked fake timers are detected.
- Env helper patterns live in `src/test-utils/env.ts`, with `captureEnv`, `captureFullEnv`, `withEnv`, and `withEnvAsync`.
- Filesystem/state isolation uses helpers such as `src/test-utils/temp-home.ts` and `test/test-env.js`, validated by `src/test-utils/temp-home.test.ts`.
- Prefer per-instance stubs and dependency objects. Examples include `extensions/msteams/src/monitor-handler/message-handler.authz.test.ts`, `src/line/auto-reply-delivery.test.ts`, and `src/telegram/bot-message.test.ts`.
- Tests use `vi.mock(...)` for module boundaries and dynamic imports after mocks when module initialization order matters, such as in `src/cli/program/register.agent.test.ts` and `src/cli/update-cli.test.ts`.
- `src/test-utils/vitest-mock-fn.ts` centralizes mock typing to avoid exporting inferred `vi.fn()` types that can trip TS declaration errors.

## CI And Workflow Clues

- `.github/workflows/ci.yml` first detects docs-only and changed scopes to skip expensive jobs when safe.
- Node-relevant CI builds `dist/` once in `build-artifacts`, runs `pnpm check`, `pnpm build:strict-smoke`, protocol checks, Node tests, extension tests, and a Bun unit lane.
- Windows CI shards `pnpm test` across six shards with `OPENCLAW_TEST_SHARDS` and `OPENCLAW_TEST_SHARD_INDEX`, uses Node 22, and caps workers for stability.
- CI config sets `OPENCLAW_TEST_WORKERS=2` and `OPENCLAW_TEST_MAX_OLD_SPACE_SIZE_MB=6144` for Linux `pnpm test` because `scripts/test-parallel.mjs` spawns multiple Node processes.
- Docs checks run only when docs changed and use `pnpm check:docs`, which includes docs formatting, docs lint, and link audit.
- Secret and workflow safety checks include pre-commit private-key detection, zizmor for changed workflows, and production dependency audit.

## Local Verification Guidance

- For logic changes, start with the narrowest impacted test file, then run the scoped suite that owns the area.
- For CLI changes, run the relevant `src/cli/**/*.test.ts` file, then `pnpm check`; add `pnpm build` when lazy imports, exports, or startup/build metadata changed.
- For gateway changes, use `pnpm test:gateway` or `pnpm exec vitest run --config vitest.gateway.config.ts <file>`.
- For channel/shared-routing changes, run the exact affected channel tests plus `pnpm test:channels`, and consider extension tests if shared plugin contracts moved.
- For extension changes, run `pnpm test:extensions` and inspect the extension `package.json` dependency placement.
- For docs changes, run `pnpm check:docs`; do not edit `docs/zh-CN/**` unless explicitly requested.
- For local flakes or resource pressure, rerun once, then isolate with a single `vitest run` invocation. Use the low-memory profile before treating concurrency failures as product regressions.
