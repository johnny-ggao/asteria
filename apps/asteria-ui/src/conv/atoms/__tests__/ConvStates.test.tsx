import { mock, test, expect } from "bun:test";
import { render, screen, fireEvent } from "@testing-library/react";
import { PageConv } from "../../../pages/PageConv";
import { NoModelGuidanceState } from "../NoModelGuidanceState";


// Empty state
test('fidelity=empty renders empty state with "开始一段对话" hero', () => {
  // inject fidelity param
  Object.defineProperty(window, "location", {
    value: { search: "?fidelity=empty" },
    writable: true,
  });
  const { container } = render(<PageConv onNav={() => {}} />);
  // agent picker lives in the centered hero for empty conversations.
  expect(container.querySelector(".conv-topbar .conv-agent-picker")).toBeNull();
  expect(container.querySelector(".state-slice.is-empty .conv-agent-picker-hero")).toBeTruthy();
  // empty state slice
  const emptySlice = container.querySelector(".state-slice.is-empty");
  expect(emptySlice).toBeTruthy();
  expect(screen.getByText("开始一段对话")).toBeTruthy();
  // quick-prompt buttons removed (Gap 5 / plan 05-12): no .prompts container
  expect(container.querySelector(".state-slice.is-empty .prompts")).toBeNull();
  // hero subtitle still rendered
  expect(screen.getByText(/把代码、设计稿、需求文档拖进来/)).toBeTruthy();
});

// Warn state
test("fidelity=warn renders warn context-full banner", () => {
  Object.defineProperty(window, "location", {
    value: { search: "?fidelity=warn" },
    writable: true,
  });
  const { container } = render(<PageConv onNav={() => {}} />);
  const warnSlice = container.querySelector(".state-slice.is-warn");
  expect(warnSlice).toBeTruthy();
  expect(screen.getByText(/上下文用量/)).toBeTruthy();
  // buttons inside warn slice — by DOM selector, not text
  const compressBtn = container.querySelector('.state-slice.is-warn .btn.btn-sm:not(.btn-primary)');
  expect(compressBtn?.textContent?.trim()).toBe("压缩");
  const branchBtn = container.querySelector('.state-slice.is-warn .btn.btn-primary');
  expect(branchBtn?.textContent?.trim()).toBe("新建分支");
});

// Error state
test("fidelity=error renders error block", () => {
  Object.defineProperty(window, "location", {
    value: { search: "?fidelity=error" },
    writable: true,
  });
  const { container } = render(<PageConv onNav={() => {}} />);
  // error block should be visible
  const errorBlock = container.querySelector(".msg-error");
  expect(errorBlock).toBeTruthy();
});

// Default fidelity: no warn/error overlays; DEMO_TURNS shown (deterministic mock path).
// Using ?fidelity=default to ensure deterministic mock data (no gateway needed).
// The real (non-fidelity) path with no gateway shows EmptyState — tested separately in
// PageConv.readPath.test.tsx.
test("fidelity=default renders normal conv without warn/error overlays", () => {
  Object.defineProperty(window, "location", {
    value: { search: "?fidelity=default" },
    writable: true,
  });
  const { container } = render(<PageConv onNav={() => {}} />);
  // fidelity=default uses DEMO_TURNS, so no empty state (turns exist)
  expect(container.querySelector(".state-slice.is-empty")).toBeNull();
  expect(container.querySelector(".state-slice.is-warn")).toBeNull();
  expect(container.querySelector(".msg-error")).toBeNull();
});

test("NoModelGuidanceState renders with correct text and handles onClick", () => {
  const onConfigure = mock(() => {});
  const { container } = render(<NoModelGuidanceState onConfigure={onConfigure} />);

  const warnSlice = container.querySelector(".state-slice.is-warn");
  expect(warnSlice).toBeTruthy();
  expect(warnSlice?.getAttribute("role")).toBe("status");

  expect(screen.getByText("还没有配置模型")).toBeTruthy();
  expect(screen.getByText(/连接一个提供商并选好默认模型/)).toBeTruthy();

  const btn = screen.getByRole("button", { name: "去配置模型" });
  expect(btn).toBeTruthy();

  fireEvent.click(btn);
  expect(onConfigure).toHaveBeenCalled();
});
