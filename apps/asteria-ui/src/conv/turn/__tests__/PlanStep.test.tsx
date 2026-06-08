/**
 * S2b PlanStep / StepDetail / SubagentPanelStub tests — RED first.
 *
 * Contract:
 *  - PlanStep: 9 kinds render correct dot + label; click expands StepDetail
 *  - pending state: non-expandable (no .is-expandable), click does nothing
 *  - running state: spinner in dot, orange label
 *  - StepDetail: each kind renders its correct detail markup
 *  - SubagentPanelStub: stub renders left color-bar + head + task + status badge
 */

import { render, fireEvent } from "@testing-library/react";
import { PlanStep } from "../PlanStep";
import { StepDetail } from "../StepDetail";
import { SubagentPanelStub } from "../SubagentPanelStub";

// ─── PlanStep: basic class + label rendering ──────────────────────────────────

const ALL_KINDS = [
  "think", "tool", "edit", "parallel", "retry",
  "todo", "websearch", "subagent", "approval",
] as const;

for (const kind of ALL_KINDS) {
  test(`PlanStep kind=${kind}: has .is-${kind} class on root`, () => {
    const { container } = render(
      <PlanStep step={{ kind, state: "done" }} isLast={false} />,
    );
    const el = container.querySelector(`.plan-step.is-${kind}`);
    expect(el).toBeTruthy();
  });

  test(`PlanStep kind=${kind}: renders .plan-step-head button`, () => {
    const { container } = render(
      <PlanStep step={{ kind, state: "done" }} isLast={false} />,
    );
    const head = container.querySelector(".plan-step-head");
    expect(head).toBeTruthy();
    expect(head!.tagName.toLowerCase()).toBe("button");
  });

  test(`PlanStep kind=${kind}: done state not pending (no opacity class)`, () => {
    const { container } = render(
      <PlanStep step={{ kind, state: "done" }} isLast={false} />,
    );
    const el = container.querySelector(".plan-step");
    expect(el!.classList.contains("is-state-pending")).toBe(false);
    expect(el!.classList.contains("is-state-done")).toBe(true);
  });
}

// ─── PlanStep: pending non-expandable ─────────────────────────────────────────

test("PlanStep pending: has .is-state-pending, no .is-expandable", () => {
  const { container } = render(
    <PlanStep step={{ kind: "tool", state: "pending" }} isLast={false} />,
  );
  const el = container.querySelector(".plan-step");
  expect(el!.classList.contains("is-state-pending")).toBe(true);
  expect(el!.classList.contains("is-expandable")).toBe(false);
});

test("PlanStep pending: click does not expand detail", () => {
  const { container } = render(
    <PlanStep step={{ kind: "tool", state: "pending" }} isLast={false} />,
  );
  const head = container.querySelector(".plan-step-head")!;
  fireEvent.click(head);
  expect(container.querySelector(".plan-step-detail")).toBeNull();
});

// ─── PlanStep: running state ──────────────────────────────────────────────────

test("PlanStep running: has .is-state-running and spinner in dot", () => {
  const { container } = render(
    <PlanStep step={{ kind: "tool", state: "running" }} isLast={false} />,
  );
  const el = container.querySelector(".plan-step");
  expect(el!.classList.contains("is-state-running")).toBe(true);
  expect(container.querySelector(".plan-step-dot .ps-spinner")).toBeTruthy();
});

// ─── PlanStep: done + expandable — click opens detail ─────────────────────────

test("PlanStep done: has .is-expandable", () => {
  const { container } = render(
    <PlanStep step={{ kind: "tool", state: "done" }} isLast={false} />,
  );
  const el = container.querySelector(".plan-step");
  expect(el!.classList.contains("is-expandable")).toBe(true);
});

test("PlanStep done: click toggles open and shows .plan-step-detail", () => {
  const { container } = render(
    <PlanStep step={{ kind: "tool", state: "done" }} isLast={false} />,
  );
  const head = container.querySelector(".plan-step-head")!;
  expect(container.querySelector(".plan-step-detail")).toBeNull();
  fireEvent.click(head);
  expect(container.querySelector(".plan-step-detail")).toBeTruthy();
  expect(container.querySelector(".plan-step.is-open")).toBeTruthy();
});

test("PlanStep done: click again collapses detail", () => {
  const { container } = render(
    <PlanStep step={{ kind: "tool", state: "done" }} isLast={false} />,
  );
  const head = container.querySelector(".plan-step-head")!;
  fireEvent.click(head);
  fireEvent.click(head);
  expect(container.querySelector(".plan-step-detail")).toBeNull();
  expect(container.querySelector(".plan-step.is-open")).toBeNull();
});

test("PlanStep done: shows .plan-step-chev when expandable", () => {
  const { container } = render(
    <PlanStep step={{ kind: "tool", state: "done" }} isLast={false} />,
  );
  expect(container.querySelector(".plan-step-chev")).toBeTruthy();
});

test("PlanStep done: shows custom label and target", () => {
  const { container } = render(
    <PlanStep
      step={{ kind: "edit", label: "写入文件", target: "src/foo.ts", state: "done" }}
      isLast={false}
    />,
  );
  const label = container.querySelector(".plan-step-label");
  expect(label!.textContent).toBe("写入文件");
  const target = container.querySelector(".plan-step-target");
  expect(target!.textContent).toBe("src/foo.ts");
});

test("PlanStep done: shows ps-running-tag when state=running", () => {
  const { container } = render(
    <PlanStep step={{ kind: "tool", state: "running" }} isLast={false} />,
  );
  expect(container.querySelector(".ps-running-tag")).toBeTruthy();
});

test("PlanStep done: shows duration in meta when done", () => {
  const { container } = render(
    <PlanStep step={{ kind: "tool", state: "done", duration: "1.2s" }} isLast={false} />,
  );
  const meta = container.querySelector(".plan-step-meta");
  expect(meta!.textContent).toContain("1.2s");
});

// ─── StepDetail: think ────────────────────────────────────────────────────────

test("StepDetail think: renders .plan-step-prose with thought text", () => {
  const { container } = render(
    <StepDetail step={{ kind: "think", state: "done", detail: "这是思考内容" }} />,
  );
  const prose = container.querySelector(".plan-step-prose");
  expect(prose).toBeTruthy();
  expect(prose!.textContent).toContain("这是思考内容");
});

// ─── StepDetail: tool ─────────────────────────────────────────────────────────

test("StepDetail tool: renders args pre and optional result pre", () => {
  const { container } = render(
    <StepDetail step={{ kind: "tool", state: "done", args: '{"path":"foo"}', result: "ok" }} />,
  );
  const pres = container.querySelectorAll(".ps-pre");
  expect(pres.length).toBeGreaterThanOrEqual(2);
  expect(pres[0].textContent).toContain("foo");
  expect(pres[1].textContent).toContain("ok");
});

test("StepDetail tool: renders .plan-step-tool wrapper", () => {
  const { container } = render(
    <StepDetail step={{ kind: "tool", state: "done", args: '{}' }} />,
  );
  expect(container.querySelector(".plan-step-tool")).toBeTruthy();
});

// ─── StepDetail: edit ─────────────────────────────────────────────────────────

test("StepDetail edit: renders .plan-step-tool (same as tool)", () => {
  const { container } = render(
    <StepDetail step={{ kind: "edit", state: "done", args: 'diff -u', result: "+foo" }} />,
  );
  expect(container.querySelector(".plan-step-tool")).toBeTruthy();
  const pres = container.querySelectorAll(".ps-pre");
  expect(pres.length).toBeGreaterThanOrEqual(1);
});

// ─── StepDetail: parallel ─────────────────────────────────────────────────────

test("StepDetail parallel: renders .plan-step-parallel with items", () => {
  const { container } = render(
    <StepDetail
      step={{
        kind: "parallel",
        state: "done",
        tools: [
          { name: "readFile", arg: "src/a.ts", latency: "0.3s" },
          { name: "readFile", arg: "src/b.ts", latency: "0.4s" },
        ],
      }}
    />,
  );
  const parallel = container.querySelector(".plan-step-parallel");
  expect(parallel).toBeTruthy();
  const items = parallel!.querySelectorAll(".plan-step-parallel-item");
  expect(items.length).toBe(2);
});

// ─── StepDetail: retry ────────────────────────────────────────────────────────

test("StepDetail retry: renders .plan-step-retry with attempt rows", () => {
  const { container } = render(
    <StepDetail
      step={{
        kind: "retry",
        state: "done",
        attempts: [
          { status: "fail", reason: "超时", dt: "0.1s" },
          { status: "ok", reason: "成功", dt: "0.5s" },
        ],
      }}
    />,
  );
  const retry = container.querySelector(".plan-step-retry");
  expect(retry).toBeTruthy();
  const rows = retry!.querySelectorAll(".ps-retry-row");
  expect(rows.length).toBe(2);
});

test("StepDetail retry: fail row has is-fail class", () => {
  const { container } = render(
    <StepDetail
      step={{
        kind: "retry",
        state: "done",
        attempts: [{ status: "fail", reason: "超时", dt: "0.1s" }],
      }}
    />,
  );
  const row = container.querySelector(".ps-retry-row");
  expect(row!.classList.contains("is-fail")).toBe(true);
});

// ─── StepDetail: todo ─────────────────────────────────────────────────────────

test("StepDetail todo: renders .plan-step-todo ul with items", () => {
  const { container } = render(
    <StepDetail
      step={{
        kind: "todo",
        state: "done",
        items: [
          { state: "done", text: "完成任务A" },
          { state: "active", text: "正在做B" },
          { state: "pending", text: "待做C" },
        ],
      }}
    />,
  );
  const ul = container.querySelector(".plan-step-todo");
  expect(ul).toBeTruthy();
  const lis = ul!.querySelectorAll(".ps-todo-item");
  expect(lis.length).toBe(3);
  expect(lis[0].classList.contains("is-done")).toBe(true);
  expect(lis[1].classList.contains("is-active")).toBe(true);
});

// ─── StepDetail: websearch ────────────────────────────────────────────────────

test("StepDetail websearch: renders query pre and result rows", () => {
  const { container } = render(
    <StepDetail
      step={{
        kind: "websearch",
        state: "done",
        query: "Vulture design tokens",
        results: [
          { title: "Vulture Design", host: "vulture.dev", fav: "#4488ff" },
        ],
      }}
    />,
  );
  const web = container.querySelector(".plan-step-web");
  expect(web).toBeTruthy();
  const pre = web!.querySelector(".ps-pre");
  expect(pre!.textContent).toContain("Vulture design tokens");
  const rows = web!.querySelectorAll(".ps-web-row");
  expect(rows.length).toBe(1);
});

// ─── StepDetail: subagent → SubagentPanelStub ─────────────────────────────────

test("StepDetail subagent: renders SubagentPanelStub (.sub-agent)", () => {
  const { container } = render(
    <StepDetail
      step={{
        kind: "subagent",
        state: "done",
        agent: "verifier",
        task: "验证代码质量",
        status: "done",
      }}
    />,
  );
  expect(container.querySelector(".sub-agent")).toBeTruthy();
});

// ─── StepDetail: approval ────────────────────────────────────────────────────

test("StepDetail approval: renders .plan-step-approval with command", () => {
  const { container } = render(
    <StepDetail
      step={{
        kind: "approval",
        state: "done",
        args: "rm -rf /tmp/vulture",
      }}
    />,
  );
  const approval = container.querySelector(".plan-step-approval");
  expect(approval).toBeTruthy();
  expect(approval!.textContent).toContain("rm -rf /tmp/vulture");
});

// ─── SubagentPanelStub ────────────────────────────────────────────────────────

test("SubagentPanelStub: renders .sub-agent with left color-bar structure", () => {
  const { container } = render(
    <SubagentPanelStub agent="verifier" task="检查测试" status="done" />,
  );
  const el = container.querySelector(".sub-agent");
  expect(el).toBeTruthy();
});

test("SubagentPanelStub: renders agent name in head", () => {
  const { container } = render(
    <SubagentPanelStub agent="verifier" task="检查测试" status="done" />,
  );
  const name = container.querySelector(".sub-agent-name");
  expect(name!.textContent).toContain("verifier");
});

test("SubagentPanelStub: renders task text", () => {
  const { container } = render(
    <SubagentPanelStub agent="verifier" task="检查测试" status="done" />,
  );
  const task = container.querySelector(".sub-agent-task");
  expect(task!.textContent).toContain("检查测试");
});

test("SubagentPanelStub: renders status badge with is-done class", () => {
  const { container } = render(
    <SubagentPanelStub agent="verifier" task="检查测试" status="done" />,
  );
  const status = container.querySelector(".sub-agent-status");
  expect(status).toBeTruthy();
  expect(status!.classList.contains("is-done")).toBe(true);
});

test("SubagentPanelStub: running status has is-running class", () => {
  const { container } = render(
    <SubagentPanelStub agent="verifier" task="检查测试" status="running" />,
  );
  const status = container.querySelector(".sub-agent-status");
  expect(status!.classList.contains("is-running")).toBe(true);
});

// ─── PlanFold integration: PlanStep replaces InlineStep ──────────────────────

test("PlanFold expanded: shows PlanStep rows with .plan-step-head buttons", () => {
  const { container } = render(
    <div>
      {/* Simulate what PlanFold renders when expanded */}
      <PlanStep step={{ kind: "tool", state: "done" }} isLast={false} />
      <PlanStep step={{ kind: "think", state: "done" }} isLast={true} />
    </div>,
  );
  const heads = container.querySelectorAll(".plan-step-head");
  expect(heads.length).toBe(2);
  // all are buttons (not divs like InlineStep was)
  for (const h of heads) {
    expect(h.tagName.toLowerCase()).toBe("button");
  }
});
