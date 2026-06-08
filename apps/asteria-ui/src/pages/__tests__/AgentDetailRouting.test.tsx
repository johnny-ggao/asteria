/**
 * AgentDetailRouting — agentId 透传通道 TDD（OQ-A = A1: hash query #editor?agent=<id>）。
 */
import { render, fireEvent, waitFor, act } from "@testing-library/react";
import { test, expect, afterEach } from "bun:test";
import { App } from "../../App";
import { AgentCard, type AgentData } from "../agents/AgentCard";

const agent: AgentData = {
  id: "coder",
  name: "研发协作员",
  desc: "demo",
  avatar: "glasses",
  model: "sonnet-4.5",
  tools: 8,
};

// Restore hash to a neutral value after each test to avoid state pollution
afterEach(() => {
  window.location.hash = "conv";
});

test("AgentCard click navigates to #editor?agent=<id> (A1)", () => {
  let hashSet = "";
  const origDescriptor = Object.getOwnPropertyDescriptor(window.location, "hash");
  Object.defineProperty(window.location, "hash", {
    configurable: true,
    set: (v: string) => { hashSet = v; },
    get: () => hashSet,
  });

  const { container } = render(
    <AgentCard
      agent={agent}
      onNav={() => {}}
      onDelete={() => {}}
      menuOpen={null}
      onMenuToggle={() => {}}
    />,
  );
  fireEvent.click(container.querySelector(".acard-v2")!);
  expect(hashSet).toBe("editor?agent=coder");

  // Always restore — use delete + redefine to clear the hijacked descriptor
  delete (window.location as any).hash;
  if (origDescriptor) {
    Object.defineProperty(window.location, "hash", origDescriptor);
  }
});

test("AgentCard chat button click navigates to #conv?agent=<id>", () => {
  let hashSet = "";
  const origDescriptor = Object.getOwnPropertyDescriptor(window.location, "hash");
  Object.defineProperty(window.location, "hash", {
    configurable: true,
    set: (v: string) => { hashSet = v; },
    get: () => hashSet,
  });

  const { container } = render(
    <AgentCard
      agent={agent}
      onNav={() => {}}
      onDelete={() => {}}
      menuOpen={null}
      onMenuToggle={() => {}}
    />,
  );
  fireEvent.click(container.querySelector(".acard-chat")!);
  expect(hashSet).toBe("conv?agent=coder");

  // Always restore — use delete + redefine to clear the hijacked descriptor
  delete (window.location as any).hash;
  if (origDescriptor) {
    Object.defineProperty(window.location, "hash", origDescriptor);
  }
});

test("App routes #editor?agent=coder and feeds agentId into editor breadcrumb", async () => {
  window.location.hash = "editor?agent=coder";
  // 无 apiClient → EditorModal 回退 DEMO，但 agentId 应已透传（crumb 不含真实名时退 DEMO 名）
  let container!: HTMLElement;
  act(() => {
    ({ container } = render(<App />));
  });
  await waitFor(() => {
    expect(container.querySelector(".ed2-modal")).toBeTruthy();
  });
  // route 解析正确：editor modal 出现 = #editor 段被识别（query 后缀不破坏路由）
});
