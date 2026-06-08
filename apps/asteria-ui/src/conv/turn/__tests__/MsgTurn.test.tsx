/**
 * MsgTurn integration tests (03-06).
 *
 * Locks the wave-4 contract:
 *  - status !== "running"  → footer MsgActions mounts (CONV-04 永显)
 *  - status === "running"  → footer NOT mounted (visual quiet during stream)
 *  - tokenTotal → formatTokens(tokenTotal) → tokens prop → .msg-actions-tokens
 *  - running + text → Cursor at end of TurnReply (CONV-05)
 *  - done → no Cursor
 *  - plan.length > 0 → PlanFold mounts; empty plan → no PlanFold
 */

import { render } from "@testing-library/react";
import { MsgTurn } from "../MsgTurn";
import type { PlanStep } from "../types";

const TOOL_STEP: PlanStep = {
  kind: "tool",
  label: "x",
  state: "done",
};

test("MsgTurn done + tokenTotal: .msg-actions.is-assist mounts", () => {
  const { container } = render(
    <MsgTurn plan={[]} replyText="hi" status="done" tokenTotal={2412} />,
  );
  expect(container.querySelector(".msg-actions.is-assist")).toBeTruthy();
});

test("MsgTurn done + tokenTotal=2412: .msg-actions-tokens contains '2.4k'", () => {
  const { container } = render(
    <MsgTurn plan={[]} replyText="hi" status="done" tokenTotal={2412} />,
  );
  const tokens = container.querySelector(".msg-actions-tokens");
  expect(tokens).toBeTruthy();
  expect(tokens!.textContent).toContain("2.4k");
});

test("MsgTurn done + tokenTotal: .msg-actions-tokens .unit text is 'tok'", () => {
  const { container } = render(
    <MsgTurn plan={[]} replyText="hi" status="done" tokenTotal={2412} />,
  );
  const unit = container.querySelector(".msg-actions-tokens .unit");
  expect(unit).toBeTruthy();
  expect(unit!.textContent).toBe("tok");
});

test("MsgTurn done without tokenTotal: actions mount, tokens tag absent", () => {
  const { container } = render(
    <MsgTurn plan={[]} replyText="hi" status="done" />,
  );
  expect(container.querySelector(".msg-actions.is-assist")).toBeTruthy();
  expect(container.querySelector(".msg-actions-tokens")).toBeNull();
});

test("MsgTurn running: .msg-actions NOT mounted (footer 抑制 during stream)", () => {
  const { container } = render(
    <MsgTurn plan={[]} replyText="" status="running" />,
  );
  expect(container.querySelector(".msg-actions")).toBeNull();
});

test("MsgTurn running + text: .stream-cursor present at reply tail", () => {
  const { container } = render(
    <MsgTurn plan={[]} replyText="streaming text" status="running" />,
  );
  expect(container.querySelector(".stream-cursor")).toBeTruthy();
});

test("MsgTurn done: no .stream-cursor (Cursor only while running)", () => {
  const { container } = render(
    <MsgTurn plan={[]} replyText="final text" status="done" />,
  );
  expect(container.querySelector(".stream-cursor")).toBeNull();
});

test("MsgTurn with plan steps: .turn-plan PlanFold mounts", () => {
  const { container } = render(
    <MsgTurn plan={[TOOL_STEP]} replyText="" status="done" />,
  );
  expect(container.querySelector(".turn-plan")).toBeTruthy();
});

test("MsgTurn with empty plan: .turn-plan absent", () => {
  const { container } = render(
    <MsgTurn plan={[]} replyText="" status="done" />,
  );
  expect(container.querySelector(".turn-plan")).toBeNull();
});
