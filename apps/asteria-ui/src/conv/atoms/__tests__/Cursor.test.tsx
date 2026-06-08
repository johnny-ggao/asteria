import { test, expect } from "bun:test";
import { render } from "@testing-library/react";
import { Cursor } from "../Cursor";

test("Cursor renders a node with .stream-cursor className", () => {
  const { container } = render(<Cursor />);
  const node = container.querySelector(".stream-cursor");
  expect(node).not.toBeNull();
});

test("Cursor node carries aria-hidden=\"true\"", () => {
  const { container } = render(<Cursor />);
  const node = container.querySelector(".stream-cursor");
  expect(node?.getAttribute("aria-hidden")).toBe("true");
});

test("Cursor node is a <span> element", () => {
  const { container } = render(<Cursor />);
  const node = container.querySelector(".stream-cursor");
  expect(node?.nodeName).toBe("SPAN");
});

test("Cursor node has no children (pure visual caret)", () => {
  const { container } = render(<Cursor />);
  const node = container.querySelector(".stream-cursor");
  expect(node?.childNodes.length).toBe(0);
});
