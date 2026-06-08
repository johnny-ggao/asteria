/**
 * S2a PlanFold / TurnReply / MsgTurn tests — RED first.
 *
 * These tests define the contract:
 *  - PlanFold: collapsed single-line summary, click-to-expand
 *  - PlanFold running state: orange spinner, auto-expanded, current step name,
 *    blinking dots, "done/total" meta
 *  - TurnReply: plain text reply; pending placeholder when running and no reply
 *  - MsgTurn: head + PlanFold + TurnReply composition
 */

import { render, fireEvent } from "@testing-library/react";
import { PlanFold } from "../PlanFold";
import { TurnReply } from "../TurnReply";
import { MsgTurn } from "../MsgTurn";

// ─── PlanFold ─────────────────────────────────────────────────────────────────

const DONE_STEPS = [
  { kind: "tool" as const, label: "读取文件", state: "done" as const, duration: "1.2s" },
  { kind: "think" as const, label: "思考", state: "done" as const },
  { kind: "edit" as const, label: "写入文件", target: "src/foo.ts", state: "done" as const, duration: "0.8s" },
  { kind: "tool" as const, label: "运行测试", state: "done" as const, duration: "4.1s" },
];

const RUNNING_STEPS = [
  { kind: "tool" as const, label: "读取文件", state: "done" as const, duration: "1.2s" },
  { kind: "think" as const, label: "深度思考", state: "running" as const },
  { kind: "edit" as const, label: "写入文件", state: "pending" as const },
];

test("PlanFold collapsed: renders .turn-plan without .is-open by default", () => {
  const { container } = render(
    <PlanFold steps={DONE_STEPS} duration="42s" status="done" />,
  );
  const plan = container.querySelector(".turn-plan");
  expect(plan).toBeTruthy();
  expect(plan!.classList.contains("is-open")).toBe(false);
});

test("PlanFold collapsed: summary shows N 步 and tool count", () => {
  const { container } = render(
    <PlanFold steps={DONE_STEPS} duration="42s" status="done" />,
  );
  const meta = container.querySelector(".turn-plan-meta");
  expect(meta).toBeTruthy();
  expect(meta!.textContent).toContain("4 步");
  expect(meta!.textContent).toContain("3 工具调用");
});

test("PlanFold collapsed: shows duration in meta", () => {
  const { container } = render(
    <PlanFold steps={DONE_STEPS} duration="42s" status="done" />,
  );
  const meta = container.querySelector(".turn-plan-meta");
  expect(meta!.textContent).toContain("42s");
});

// gap #3 + #4 closure (03-10):
// - duration wrapped in .turn-plan-duration container
// - leading <IconClock /> SVG (width/height 11) replaces ".d" separator on duration
// - meta-mono nested inside .turn-plan-duration carries the duration text
test("PlanFold gap-3-4: duration renders inside .turn-plan-duration with IconClock SVG", () => {
  const { container } = render(
    <PlanFold steps={DONE_STEPS} duration="7.3s" status="done" />,
  );
  const duration = container.querySelector(".turn-plan-duration");
  expect(duration).toBeTruthy();
  const svg = duration!.querySelector("svg");
  expect(svg).toBeTruthy();
  expect(svg!.getAttribute("width")).toBe("11");
  expect(svg!.getAttribute("height")).toBe("11");
  expect(svg!.getAttribute("aria-hidden")).toBe("true");
  const mono = duration!.querySelector(".meta-mono");
  expect(mono).toBeTruthy();
  expect(mono!.textContent).toBe("7.3s");
});

test("PlanFold collapsed: shows done-ring icon (not spinner)", () => {
  const { container } = render(
    <PlanFold steps={DONE_STEPS} duration="42s" status="done" />,
  );
  const icon = container.querySelector(".turn-plan-icon");
  expect(icon).toBeTruthy();
  expect(icon!.querySelector(".turn-plan-spin")).toBeNull();
});

test("PlanFold collapsed: head is a button for click-to-expand", () => {
  const { container } = render(
    <PlanFold steps={DONE_STEPS} duration="42s" status="done" />,
  );
  const head = container.querySelector(".turn-plan-head");
  expect(head).toBeTruthy();
  expect(head!.tagName.toLowerCase()).toBe("button");
});

test("PlanFold: click expands and shows .turn-plan-body with steps", () => {
  const { container } = render(
    <PlanFold steps={DONE_STEPS} duration="42s" status="done" />,
  );
  const head = container.querySelector(".turn-plan-head")!;
  fireEvent.click(head);
  const plan = container.querySelector(".turn-plan");
  expect(plan!.classList.contains("is-open")).toBe(true);
  const body = container.querySelector(".turn-plan-body");
  expect(body).toBeTruthy();
  // should have one row per step
  const steps = body!.querySelectorAll(".plan-step");
  expect(steps.length).toBe(4);
});

test("PlanFold: click again collapses", () => {
  const { container } = render(
    <PlanFold steps={DONE_STEPS} duration="42s" status="done" />,
  );
  const head = container.querySelector(".turn-plan-head")!;
  fireEvent.click(head);
  fireEvent.click(head);
  const plan = container.querySelector(".turn-plan");
  expect(plan!.classList.contains("is-open")).toBe(false);
});

test("PlanFold running: has .is-running class on .turn-plan", () => {
  const { container } = render(
    <PlanFold steps={RUNNING_STEPS} status="running" />,
  );
  const plan = container.querySelector(".turn-plan");
  expect(plan!.classList.contains("is-running")).toBe(true);
});

test("PlanFold running: auto-expanded (is-open)", () => {
  const { container } = render(
    <PlanFold steps={RUNNING_STEPS} status="running" />,
  );
  const plan = container.querySelector(".turn-plan");
  expect(plan!.classList.contains("is-open")).toBe(true);
});

test("PlanFold running: shows spinner .turn-plan-spin in icon", () => {
  const { container } = render(
    <PlanFold steps={RUNNING_STEPS} status="running" />,
  );
  const icon = container.querySelector(".turn-plan-icon");
  expect(icon!.querySelector(".turn-plan-spin")).toBeTruthy();
});

test("PlanFold running: title contains current running step label", () => {
  const { container } = render(
    <PlanFold steps={RUNNING_STEPS} status="running" />,
  );
  const title = container.querySelector(".turn-plan-title");
  expect(title).toBeTruthy();
  expect(title!.textContent).toContain("深度思考");
});

test("PlanFold running: title has .turn-plan-dots animation span", () => {
  const { container } = render(
    <PlanFold steps={RUNNING_STEPS} status="running" />,
  );
  const dots = container.querySelector(".turn-plan-dots");
  expect(dots).toBeTruthy();
});

test("PlanFold running: meta shows doneCount / total format", () => {
  const { container } = render(
    <PlanFold steps={RUNNING_STEPS} status="running" />,
  );
  const meta = container.querySelector(".turn-plan-meta");
  expect(meta!.textContent).toContain("1 / 3 步");
});

test("PlanFold running: pending step has .is-state-pending (opacity)", () => {
  const { container } = render(
    <PlanFold steps={RUNNING_STEPS} status="running" />,
  );
  const body = container.querySelector(".turn-plan-body");
  expect(body).toBeTruthy();
  const pendingStep = body!.querySelector(".plan-step.is-state-pending");
  expect(pendingStep).toBeTruthy();
});

test("PlanFold running: running step has .is-state-running", () => {
  const { container } = render(
    <PlanFold steps={RUNNING_STEPS} status="running" />,
  );
  const body = container.querySelector(".turn-plan-body");
  const runningStep = body!.querySelector(".plan-step.is-state-running");
  expect(runningStep).toBeTruthy();
});

test("PlanFold running: step with kind class set correctly", () => {
  const { container } = render(
    <PlanFold steps={RUNNING_STEPS} status="running" />,
  );
  const body = container.querySelector(".turn-plan-body");
  expect(body!.querySelector(".plan-step.is-tool")).toBeTruthy();
  expect(body!.querySelector(".plan-step.is-think")).toBeTruthy();
});

test("PlanFold no-plan: renders nothing", () => {
  const { container } = render(
    <PlanFold steps={[]} status="done" />,
  );
  const plan = container.querySelector(".turn-plan");
  expect(plan).toBeNull();
});

test("PlanFold done: has .is-done class", () => {
  const { container } = render(
    <PlanFold steps={DONE_STEPS} duration="42s" status="done" />,
  );
  const plan = container.querySelector(".turn-plan");
  expect(plan!.classList.contains("is-done")).toBe(true);
});

// ─── TurnReply ───────────────────────────────────────────────────────────────

test("TurnReply: renders .msg-assist-wrap with reply text", () => {
  const { container } = render(
    <TurnReply text="好的，我来分析一下。" status="done" />,
  );
  const wrap = container.querySelector(".msg-assist-wrap");
  expect(wrap).toBeTruthy();
  expect(wrap!.textContent).toContain("好的，我来分析一下。");
});

test("TurnReply running with no text: shows pending placeholder", () => {
  const { container } = render(
    <TurnReply text="" status="running" />,
  );
  const pending = container.querySelector(".turn-reply-pending");
  expect(pending).toBeTruthy();
  const dots = pending!.querySelector(".trp-dots");
  expect(dots).toBeTruthy();
  expect(pending!.textContent).toContain("正在生成回复");
});

test("TurnReply running with text: shows reply text, no pending", () => {
  const { container } = render(
    <TurnReply text="正在输出…" status="running" />,
  );
  const wrap = container.querySelector(".msg-assist-wrap");
  expect(wrap).toBeTruthy();
  const pending = container.querySelector(".turn-reply-pending");
  expect(pending).toBeNull();
});

test("TurnReply done with empty text: renders nothing", () => {
  const { container } = render(
    <TurnReply text="" status="done" />,
  );
  // no wrap and no pending
  expect(container.querySelector(".msg-assist-wrap")).toBeNull();
  expect(container.querySelector(".turn-reply-pending")).toBeNull();
});

// ─── MsgTurn ─────────────────────────────────────────────────────────────────

test("MsgTurn: renders .msg-turn wrapper with is-done", () => {
  const { container } = render(
    <MsgTurn
      plan={DONE_STEPS}
      replyText="完成了分析。"
      status="done"
      duration="42s"
    />,
  );
  const turn = container.querySelector(".msg-turn");
  expect(turn).toBeTruthy();
  expect(turn!.classList.contains("is-done")).toBe(true);
});

test("MsgTurn: contains PlanFold and TurnReply", () => {
  const { container } = render(
    <MsgTurn
      plan={DONE_STEPS}
      replyText="完成了分析。"
      status="done"
      duration="42s"
    />,
  );
  expect(container.querySelector(".turn-plan")).toBeTruthy();
  expect(container.querySelector(".msg-assist-wrap")).toBeTruthy();
});

test("MsgTurn running: .msg-turn has is-running", () => {
  const { container } = render(
    <MsgTurn
      plan={RUNNING_STEPS}
      replyText=""
      status="running"
    />,
  );
  const turn = container.querySelector(".msg-turn");
  expect(turn!.classList.contains("is-running")).toBe(true);
});

test("MsgTurn running with no reply: shows pending placeholder", () => {
  const { container } = render(
    <MsgTurn
      plan={RUNNING_STEPS}
      replyText=""
      status="running"
    />,
  );
  expect(container.querySelector(".turn-reply-pending")).toBeTruthy();
});

test("MsgTurn without plan: no .turn-plan rendered", () => {
  const { container } = render(
    <MsgTurn
      plan={[]}
      replyText="没有计划，只有回复。"
      status="done"
    />,
  );
  expect(container.querySelector(".turn-plan")).toBeNull();
  expect(container.querySelector(".msg-assist-wrap")).toBeTruthy();
});
