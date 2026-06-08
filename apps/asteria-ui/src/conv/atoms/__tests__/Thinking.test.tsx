import { test, expect } from "bun:test";
import { fireEvent, render } from "@testing-library/react";
import { Thinking } from "../Thinking";

test("Thinking renders .msg-thinking node with no .is-open class by default", () => {
  const { container } = render(<Thinking summary="思考" body="详细" />);
  const node = container.querySelector(".msg-thinking");
  expect(node).not.toBeNull();
  expect(node?.classList.contains("is-open")).toBe(false);
});

test("Thinking renders .msg-thinking-body DOM node even when collapsed", () => {
  const { container } = render(<Thinking summary="思考" body="详细" />);
  const body = container.querySelector(".msg-thinking-body");
  expect(body).not.toBeNull();
});

test("Thinking with defaultOpen=true renders .msg-thinking.is-open", () => {
  const { container } = render(
    <Thinking summary="思考" body="详细" defaultOpen={true} />,
  );
  const node = container.querySelector(".msg-thinking");
  expect(node?.classList.contains("is-open")).toBe(true);
});

test("Thinking head click toggles is-open on", () => {
  const { container } = render(<Thinking summary="思考" body="详细" />);
  const head = container.querySelector(".msg-thinking-head");
  expect(head).not.toBeNull();
  fireEvent.click(head as Element);
  const node = container.querySelector(".msg-thinking");
  expect(node?.classList.contains("is-open")).toBe(true);
});

test("Thinking head click twice toggles is-open back off", () => {
  const { container } = render(<Thinking summary="思考" body="详细" />);
  const head = container.querySelector(".msg-thinking-head");
  fireEvent.click(head as Element);
  fireEvent.click(head as Element);
  const node = container.querySelector(".msg-thinking");
  expect(node?.classList.contains("is-open")).toBe(false);
});

test("Thinking with durationMs renders .msg-thinking-meta containing formatted seconds", () => {
  const { container } = render(
    <Thinking summary="思考" body="详细" durationMs={1234} />,
  );
  const meta = container.querySelector(".msg-thinking-meta");
  expect(meta).not.toBeNull();
  expect(meta?.textContent).toContain("1.2s");
});

test("Thinking without durationMs does not render .msg-thinking-meta", () => {
  const { container } = render(<Thinking summary="思考" body="详细" />);
  const meta = container.querySelector(".msg-thinking-meta");
  expect(meta).toBeNull();
});
