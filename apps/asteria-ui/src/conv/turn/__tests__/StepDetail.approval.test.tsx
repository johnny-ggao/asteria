/**
 * react-runtime/06 L2: the plan-approval card (submit_plan).
 *
 * Verifies the existing ApprovalDetail renders the numbered plan that
 * partsToTurnProps put into step.args, and that clicking 允许/拒绝 dispatches
 * workflowsApi.approve(client, runId, {callId, decision}) — the contract the
 * /approve continuation depends on. Uses a mock ApiClient (component layer).
 */
import { render, fireEvent, waitFor } from "@testing-library/react";

import { StepDetail } from "../StepDetail";
import type { ApiClient } from "../../../runtime/apiClient";

const PLAN_ARGS = "拟执行计划:\n1. 读取配置\n2. 改写路由\n3. 跑测试";

function mockClient() {
  const calls: { url: string; body: unknown }[] = [];
  const client = {
    post: (url: string, body: unknown) => {
      calls.push({ url, body });
      return Promise.resolve({});
    },
  } as unknown as ApiClient;
  return { client, calls };
}

function renderApproval(client: ApiClient) {
  return render(
    <StepDetail
      step={{
        kind: "approval",
        state: "running",
        args: PLAN_ARGS,
        callId: "c1",
        runId: "r1",
      }}
      client={client}
    />,
  );
}

test("approval card renders the numbered plan + allow/deny buttons", () => {
  const { client } = mockClient();
  const { container } = renderApproval(client);

  const approval = container.querySelector(".plan-step-approval");
  expect(approval).toBeTruthy();
  expect(approval!.textContent).toContain("拟执行计划");
  expect(approval!.textContent).toContain("1. 读取配置");
  expect(approval!.textContent).toContain("3. 跑测试");

  expect(container.querySelector(".ps-approval-btn.is-allow")).toBeTruthy();
  expect(container.querySelector(".ps-approval-btn.is-deny")).toBeTruthy();
});

test("clicking 允许 → approve(runId, {callId, decision: allow})", async () => {
  const { client, calls } = mockClient();
  const { container } = renderApproval(client);

  fireEvent.click(container.querySelector(".ps-approval-btn.is-allow")!);
  await waitFor(() => expect(calls.length).toBe(1));
  expect(calls[0].url).toContain("/v1/workflows/r1/approve");
  expect(calls[0].body).toEqual({ callId: "c1", decision: "allow" });
});

test("clicking 拒绝 → approve(runId, {callId, decision: deny})", async () => {
  const { client, calls } = mockClient();
  const { container } = renderApproval(client);

  fireEvent.click(container.querySelector(".ps-approval-btn.is-deny")!);
  await waitFor(() => expect(calls.length).toBe(1));
  expect(calls[0].body).toEqual({ callId: "c1", decision: "deny" });
});

test("missing client/callId → buttons cannot submit (shows guard error)", async () => {
  const { container } = render(
    <StepDetail
      step={{ kind: "approval", state: "running", args: PLAN_ARGS, callId: "c1", runId: "r1" }}
    />,
  );
  // No client → handleApprove sets an error instead of calling approve.
  fireEvent.click(container.querySelector(".ps-approval-btn.is-allow")!);
  await waitFor(() =>
    expect(container.querySelector(".msg-error")?.textContent).toContain("审批信息缺失"),
  );
});
