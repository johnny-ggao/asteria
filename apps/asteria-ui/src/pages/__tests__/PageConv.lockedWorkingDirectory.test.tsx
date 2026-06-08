/**
 * PageConv.lockedWorkingDirectory.test.tsx — Phase 8 Plan 02 Task 2.
 *
 * Pure-function unit tests for `computeLockedWorkingDirectory`, the
 * boolean expression that gates the workspace picker on the conv page.
 *
 * Strategy A (per plan): the formula is extracted from PageConv into
 * an exported pure function so it can be tested without standing up
 * RuntimeProvider, apiClient, SSE fixtures, or any of the heavier
 * dependencies that the surrounding PageConv tree pulls in.
 *
 * Cases covered:
 *   - Test 1 (D-04 严格): 新 conv (initialConversationId === null) +
 *     workingDirectory set + ready + hasMessages = false → false
 *   - Test 2 (D-17 精化版): 同上 + hasMessages = true → true
 *   - Test 3 (D-16 健壮性): 加载已有 conv (initialConversationId 非空)
 *     + workingDirectory set + ready + hasMessages = false → true
 */

import { describe, it, expect } from "bun:test";
import { computeLockedWorkingDirectory } from "../PageConv";

describe("computeLockedWorkingDirectory (D-17 精化版)", () => {
  it("Test 1 (D-04 新会话未发消息 → 不锁定)", () => {
    expect(
      computeLockedWorkingDirectory({
        conversationReady: true,
        workingDirectory: "/tmp/foo",
        initialConversationId: null,
        hasMessages: false,
      }),
    ).toBe(false);
  });

  it("Test 2 (D-17 首消息后 → 锁定)", () => {
    expect(
      computeLockedWorkingDirectory({
        conversationReady: true,
        workingDirectory: "/tmp/foo",
        initialConversationId: null,
        hasMessages: true,
      }),
    ).toBe(true);
  });

  it("Test 3 (D-16 加载已有会话 → 即锁)", () => {
    expect(
      computeLockedWorkingDirectory({
        conversationReady: true,
        workingDirectory: "/tmp/foo",
        initialConversationId: "c-1",
        hasMessages: false,
      }),
    ).toBe(true);
  });

  it("conversationReady=false + 历史 conv → 不锁(等待 ready 信号)", () => {
    expect(
      computeLockedWorkingDirectory({
        conversationReady: false,
        workingDirectory: "/tmp/foo",
        initialConversationId: "c-1",
        hasMessages: false,
      }),
    ).toBe(false);
  });

  it("workingDirectory=null + 历史 conv ready 但有消息 → 锁(hasMessages 路径)", () => {
    expect(
      computeLockedWorkingDirectory({
        conversationReady: true,
        workingDirectory: null,
        initialConversationId: "c-1",
        hasMessages: true,
      }),
    ).toBe(true);
  });

  it("workingDirectory=null + 历史 conv ready 无消息 → 不锁(允许首次选)", () => {
    expect(
      computeLockedWorkingDirectory({
        conversationReady: true,
        workingDirectory: null,
        initialConversationId: "c-1",
        hasMessages: false,
      }),
    ).toBe(false);
  });
});
