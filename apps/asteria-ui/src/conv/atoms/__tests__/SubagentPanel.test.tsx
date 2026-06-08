/**
 * SubagentPanel tests — RED phase (Slice 3).
 *
 * Asserts:
 *   - done:    purple left bar (.sub-agent.is-done), "完成" badge, output + "查看完整对话" link
 *   - running: orange left bar (.sub-agent.is-running), spinner sas-spin, log rows
 *   - error:   red left bar (.sub-agent.is-error), "失败" badge
 */

import { render, screen } from "@testing-library/react";
import { SubagentPanel } from "../SubagentPanel";

const DONE_LOG = [
  { state: "done", text: "读取设计文件", dt: "0.4s" },
  { state: "done", text: "分析 token 层级", dt: "2.1s" },
];

test("done state: renders purple-variant container + 完成 badge + 查看完整对话 link", () => {
  const { container } = render(
    <SubagentPanel
      agent="verifier"
      task="验证 tokens.css 与设计稿的 pixel-fidelity"
      status="done"
      log={DONE_LOG}
      output="token 体系校验完毕，所有值与设计稿一致。"
    />
  );
  const root = container.querySelector(".sub-agent.is-done");
  expect(root).toBeTruthy();
  expect(screen.getByText("完成")).toBeTruthy();
  expect(screen.getByText("查看完整对话 →")).toBeTruthy();
});

test("running state: renders is-running container + sas-spin + 运行中 badge", () => {
  const RUNNING_LOG = [
    { state: "done",    text: "读取设计文件", dt: "0.4s" },
    { state: "running", text: "分析 token 层级" },
    { state: "pending", text: "生成报告" },
  ];
  const { container } = render(
    <SubagentPanel
      agent="verifier"
      task="分析中…"
      status="running"
      log={RUNNING_LOG}
    />
  );
  const root = container.querySelector(".sub-agent.is-running");
  expect(root).toBeTruthy();
  expect(screen.getByText("运行中")).toBeTruthy();
  // spinner element inside badge
  expect(container.querySelector(".sas-spin")).toBeTruthy();
  // running log row
  expect(container.querySelector(".sal-row.is-running")).toBeTruthy();
  // pending log row
  expect(container.querySelector(".sal-row.is-pending")).toBeTruthy();
});

test("error state: renders is-error container + 失败 badge", () => {
  const { container } = render(
    <SubagentPanel
      agent="verifier"
      task="验证"
      status="error"
    />
  );
  const root = container.querySelector(".sub-agent.is-error");
  expect(root).toBeTruthy();
  expect(screen.getByText("失败")).toBeTruthy();
});

test("mono agent name in sub-agent-name span", () => {
  const { container } = render(
    <SubagentPanel agent="builder" task="构建 UI" status="done" />
  );
  const nameEl = container.querySelector(".sub-agent-name");
  expect(nameEl).toBeTruthy();
  expect(nameEl!.textContent).toBe("builder");
});

test("avatar shows first letter uppercase", () => {
  const { container } = render(
    <SubagentPanel agent="verifier" status="done" />
  );
  const avatar = container.querySelector(".sub-agent-avatar");
  expect(avatar?.textContent).toBe("V");
});

test("log rows render with correct states", () => {
  const { container } = render(
    <SubagentPanel
      agent="verifier"
      status="done"
      log={DONE_LOG}
    />
  );
  const rows = container.querySelectorAll(".sal-row");
  expect(rows.length).toBe(2);
  expect(rows[0].classList.contains("is-done")).toBe(true);
  expect(rows[1].classList.contains("is-done")).toBe(true);
});

test("output block renders with sao-section label when provided", () => {
  const { container } = render(
    <SubagentPanel
      agent="verifier"
      status="done"
      output="校验结果：全部通过"
    />
  );
  const outputBlock = container.querySelector(".sub-agent-output");
  expect(outputBlock).toBeTruthy();
  const section = container.querySelector(".sao-section");
  expect(section?.textContent).toBe("输出");
});

test("no output block when output prop is absent", () => {
  const { container } = render(
    <SubagentPanel agent="verifier" status="done" />
  );
  expect(container.querySelector(".sub-agent-output")).toBeNull();
});
