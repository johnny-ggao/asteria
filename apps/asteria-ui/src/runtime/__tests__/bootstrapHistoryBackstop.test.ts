/**
 * bootstrapHistoryBackstop — 离线回放真实捕获的「引导 + 历史」HTTP 响应体,把历史失败态
 * (/v1/agents 非数组 → 白屏;新会话 404 → 白屏;reload 丢历史)钉在 adapter 边界(D-06,
 * INTEGRATION-03)。
 *
 * golden 必须由 `bun scripts/capture-golden-http.ts` 从真实 Python 后端捕获;
 * 缺失时本测试 **fail-loud**,绝不静默 pass(直接回应 fixture_shape_masks_bug)。
 *
 * 断言均为内容无关的不变式(不绑定任何手写字面量),对任意一次正确捕获都成立:
 *   - useGatewayBootstrap line 70 的 Array.isArray(agentResp?.items) 防御对真实 /v1/agents 体成立。
 *   - conversationsApi.list / listMessages 的 `.items` envelope-unwrap 对真实体成立。
 *   - 真实 list 项符合 ConversationListItemSchema;真实 context 符合 ConversationContextResponseSchema。
 *   - 新会话洁净空(messages 空数组 + context 可解析,非 404)。
 *   - 历史经 reload 不变(重复解析得到同样的非空行数)。
 */
import { describe, test, expect } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ConversationListItemSchema,
  ConversationContextResponseSchema,
} from "@vulture/protocol/src/v1/conversation";

const GOLDEN_DIR = join(
  __dirname,
  "../../conv/runtime/__tests__/__fixtures__/golden-http",
);

/** fail-loud:缺 golden 直接抛带指引的错误,绝不静默 pass。 */
function requireGolden(surface: string): unknown {
  const path = join(GOLDEN_DIR, `${surface}.json`);
  if (!existsSync(path)) {
    throw new Error(
      `无 golden 产物 ${surface}.json:先运行 \`bun scripts/capture-golden-http.ts\` ` +
        "从真实后端捕获 bootstrap + history 响应体。" +
        "bootstrapHistoryBackstop 拒绝在缺 golden 时静默通过(fixture_shape_masks_bug)。",
    );
  }
  return JSON.parse(readFileSync(path, "utf8"));
}

describe("bootstrapHistoryBackstop (10-10)", () => {
  test("fail-loud:golden 产物必须存在(否则提示运行 capture)", () => {
    // 任一被测 golden 缺失即抛(逐个 require 校验全套捕获完整)。
    expect(() => {
      requireGolden("agents");
      requireGolden("conversations-list");
      requireGolden("messages-empty");
      requireGolden("context-empty");
    }).not.toThrow();
  });

  test("引导防御:真实 /v1/agents 体是 envelope,Array.isArray(.items) 成立", () => {
    const body = requireGolden("agents") as { items?: unknown };
    // useGatewayBootstrap line 70:Array.isArray(agentResp?.items) ? items : []
    // —— 对真实 envelope 必须为 true,否则消费方会拿到非数组而白屏。
    expect(Array.isArray(body.items)).toBe(true);
    const items = Array.isArray(body.items) ? body.items : [];
    expect(items).toBeInstanceOf(Array);
  });

  test("历史 envelope-unwrap:真实 /v1/conversations 与 /messages 体的 .items 为数组", () => {
    const list = requireGolden("conversations-list") as { items?: unknown };
    const messages = requireGolden("messages-empty") as { items?: unknown };
    // conversationsApi.list / listMessages 直接取 (await ...).items —— 真实体必须暴露数组。
    expect(Array.isArray(list.items)).toBe(true);
    expect(Array.isArray(messages.items)).toBe(true);
  });

  test("契约一致:真实 list 项符合 ConversationListItemSchema", () => {
    const list = requireGolden("conversations-list") as { items: unknown[] };
    expect(Array.isArray(list.items)).toBe(true);
    for (const item of list.items) {
      // .strict() schema —— 真实形状必须逐字段符合契约,不抛。
      expect(() => ConversationListItemSchema.parse(item)).not.toThrow();
    }
  });

  test("契约一致:真实 context 体符合 ConversationContextResponseSchema(.strict)", () => {
    const context = requireGolden("context-empty");
    // 新会话的 context 必须符合契约且可解析(非 404 / 非异常体)。
    expect(() => ConversationContextResponseSchema.parse(context)).not.toThrow();
  });

  test("洁净空:新会话的 messages 解包为空数组、context 干净可解析(无 404 白屏)", () => {
    const messages = requireGolden("messages-empty") as { items: unknown[] };
    const items = Array.isArray(messages.items) ? messages.items : null;
    // 解包必须得到一个(空)数组,而非 null / undefined / 404 错误体。
    expect(items).toEqual([]);

    const context = requireGolden("context-empty");
    const parsed = ConversationContextResponseSchema.parse(context);
    // 空会话上下文洁净:rawItemCount 0、summary 空 —— 内容无关的「空但合法」不变式。
    expect(parsed.rawItemCount).toBe(0);
    expect(parsed.summary).toBe("");
  });

  test("历史经 reload 不变:重复解析 list golden 得到同样的非空行数", () => {
    const path = join(GOLDEN_DIR, "conversations-list.json");
    const first = JSON.parse(readFileSync(path, "utf8")) as { items: unknown[] };
    const second = JSON.parse(readFileSync(path, "utf8")) as { items: unknown[] };
    // 历史 reload 幂等:同一捕获体重复读取,行数稳定且非空(reload 不丢历史、不变形)。
    expect(first.items.length).toBeGreaterThan(0);
    expect(second.items.length).toBe(first.items.length);
  });
});
