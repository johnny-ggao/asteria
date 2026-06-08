/**
 * goldenReplay — 离线回放真实录制的 golden SSE,把历史失败态(白屏 / 无限-thinking /
 * 重复渲染)钉在 adapter 层(D-04,FRONTEND-02)。
 *
 * golden 必须由 `bun scripts/capture-golden-sse.ts` 从真实 Python 后端录制(D-05);
 * 缺失时本测试 **fail-loud**,绝不静默 pass(直接回应 fixture_shape_masks_bug)。
 *
 * 断言均为内容无关的不变式(不绑定任何手写字面量),对任意一次正确录制都成立。
 */
import { describe, test, expect } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseRunEventFrame } from "../normalizeRunEvents";
import { partsToTurnProps } from "../partsToTurnProps";
import { runReducer } from "../useConversationRun";
import type { SseFrame } from "../../../runtime/sse";

const GOLDEN_DIR = join(__dirname, "__fixtures__/golden-sse");

const TERMINAL_TYPES = new Set([
  "workflow.sdk.completed",
  "workflow.sdk.failed",
  "workflow.cancelled",
  "run.completed",
  "run.failed",
  "run.cancelled",
]);

function listGoldenFiles(): string[] {
  let entries: string[] = [];
  try {
    entries = readdirSync(GOLDEN_DIR);
  } catch {
    entries = [];
  }
  return entries.filter((name) => name.endsWith(".jsonl"));
}

/** fail-loud:缺 golden 直接抛带指引的错误,绝不静默 pass。 */
function requireGoldenFiles(): string[] {
  const files = listGoldenFiles();
  if (files.length === 0) {
    throw new Error(
      "无 golden 产物:先运行 `bun scripts/capture-golden-sse.ts` 从真实后端录制 SSE。" +
        "goldenReplay 拒绝在缺 golden 时静默通过(fixture_shape_masks_bug)。",
    );
  }
  return files;
}

function readFrames(file: string): SseFrame[] {
  const content = readFileSync(join(GOLDEN_DIR, file), "utf8");
  return content
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as SseFrame);
}

function frameType(frame: SseFrame): string {
  if (!frame.data) {return frame.event;}
  try {
    const parsed = JSON.parse(frame.data) as { type?: unknown };
    return typeof parsed.type === "string" ? parsed.type : frame.event;
  } catch {
    return frame.event;
  }
}

function makeInitialState() {
  return {
    status: "idle" as const,
    events: [],
    lastEventId: undefined,
    seenKeys: new Set<string>(),
  };
}

describe("goldenReplay (09-03)", () => {
  test("fail-loud:golden 产物必须存在(否则提示运行 capture)", () => {
    const files = requireGoldenFiles();
    expect(files.length).toBeGreaterThan(0);
  });

  test("白屏防御:逐帧 parseRunEventFrame 不抛、不解析的帧落 null(边界数组防御)", () => {
    const files = requireGoldenFiles();
    for (const file of files) {
      const frames = readFrames(file);
      const parsed = frames.map((frame) => parseRunEventFrame(frame));
      // parseRunEventFrame 返回 RunEvent | null —— 永不抛;非法帧落 null 而非空渲染。
      expect(Array.isArray(parsed)).toBe(true);
      const events = parsed.filter((ev): ev is NonNullable<typeof ev> => ev !== null);
      // partsToTurnProps 对正常事件 + 空数组都不得抛(Array.isArray 防御)。
      expect(() => partsToTurnProps(events)).not.toThrow();
    }
    expect(() => partsToTurnProps([])).not.toThrow();
  });

  test("无限-thinking 防御:含终态帧的 golden 回放后 status === done", () => {
    const files = requireGoldenFiles();
    let assertedTerminal = false;
    for (const file of files) {
      const frames = readFrames(file);
      const hasTerminal = frames.some((frame) => TERMINAL_TYPES.has(frameType(frame)));
      if (!hasTerminal) {continue;}
      const events = frames
        .map((frame) => parseRunEventFrame(frame))
        .filter((ev): ev is NonNullable<typeof ev> => ev !== null);
      const props = partsToTurnProps(events);
      expect(props.status).toBe("done");
      assertedTerminal = true;
    }
    // 至少一个 golden 场景覆盖终态(否则录制不完整)。
    expect(assertedTerminal).toBe(true);
  });

  test("seq 去重:重放相同 seq 的帧为 no-op(消费 09-02 reducer)", () => {
    const files = requireGoldenFiles();
    let assertedDedup = false;
    for (const file of files) {
      const events = readFrames(file)
        .map((frame) => parseRunEventFrame(frame))
        .filter((ev): ev is NonNullable<typeof ev> => ev !== null);
      const first = events.find((ev) => typeof ev.seq === "number");
      if (!first) {continue;}
      let state = makeInitialState();
      state = runReducer(state, { type: "event", event: first, eventId: undefined });
      const afterFirst = state.events.length;
      // 相同 seq 重放第二次 → 去重 no-op。
      state = runReducer(state, { type: "event", event: first, eventId: undefined });
      expect(state.events.length).toBe(afterFirst);
      assertedDedup = true;
      break;
    }
    expect(assertedDedup).toBe(true);
  });

  test("finalText:含 text + 终态的 golden 回放后暴露非空 reply", () => {
    const files = requireGoldenFiles();
    let assertedFinal = false;
    for (const file of files) {
      const frames = readFrames(file);
      const hasTerminal = frames.some((frame) => TERMINAL_TYPES.has(frameType(frame)));
      // Match the text-delta event specifically — a bare "text" substring also hits
      // "workflow.context.built" ("con*text*"), which would wrongly pull in
      // reasoning-only runs that legitimately produce no reply text.
      const hasText = frames.some((frame) => frameType(frame).includes("text_delta"));
      if (!hasTerminal || !hasText) {continue;}
      const events = frames
        .map((frame) => parseRunEventFrame(frame))
        .filter((ev): ev is NonNullable<typeof ev> => ev !== null);
      const props = partsToTurnProps(events);
      expect(props.reply.text.length).toBeGreaterThan(0);
      assertedFinal = true;
    }
    expect(assertedFinal).toBe(true);
  });
});
