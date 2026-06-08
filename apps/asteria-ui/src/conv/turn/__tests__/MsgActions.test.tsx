/**
 * MsgActions / formatTokens tests — RED first (Plan 03-03).
 *
 * Contract:
 *  - formatTokens: undefined → undefined; <1000 → String(n); >=1000 → "X.Xk"
 *    (always 1 decimal, e.g. 1.0k / 2.4k / 12.3k).
 *  - MsgActions assist side: 3 永显 buttons (copy / like / dislike), no .lbl.
 *  - MsgActions user side: 2 buttons (copy / retry) with .lbl, no token tag.
 *  - tokens undefined or "" → no .msg-actions-tokens.
 *  - tokens "2.4k" → renders text starting with "2.4k" and a child `.unit`
 *    containing "tok".
 *
 * Design source: .design-handoff/project/shared/conv-atoms.jsx:33-55
 *                .design-handoff/project/shared/conv-extra-4.css:51-124
 */

import { render, fireEvent } from "@testing-library/react";
import { MsgActions, formatTokens } from "../MsgActions";

// ─── formatTokens ────────────────────────────────────────────────────────────

test("formatTokens(undefined) returns undefined", () => {
  expect(formatTokens(undefined)).toBe(undefined);
});

test("formatTokens(0) returns '0'", () => {
  expect(formatTokens(0)).toBe("0");
});

test("formatTokens(940) returns '940'", () => {
  expect(formatTokens(940)).toBe("940");
});

test("formatTokens(999) returns '999'", () => {
  expect(formatTokens(999)).toBe("999");
});

test("formatTokens(1000) returns '1.0k' (>=1000 always 1 decimal)", () => {
  expect(formatTokens(1000)).toBe("1.0k");
});

test("formatTokens(1049) returns '1.0k' (Math.round(10.49)/10 = 1.0)", () => {
  expect(formatTokens(1049)).toBe("1.0k");
});

test("formatTokens(1050) returns '1.1k' (Math.round(10.5)/10 = 1.1 inflection)", () => {
  expect(formatTokens(1050)).toBe("1.1k");
});

test("formatTokens(2412) returns '2.4k'", () => {
  expect(formatTokens(2412)).toBe("2.4k");
});

test("formatTokens(12345) returns '12.3k'", () => {
  expect(formatTokens(12345)).toBe("12.3k");
});

// ─── MsgActions assist side ──────────────────────────────────────────────────

test("MsgActions assist: renders .msg-actions.is-assist node", () => {
  const { container } = render(<MsgActions side="assist" tokens="2.4k" />);
  const node = container.querySelector(".msg-actions.is-assist");
  expect(node).toBeTruthy();
});

test("MsgActions assist: renders 3 buttons (copy / like / dislike)", () => {
  const { container } = render(<MsgActions side="assist" tokens="2.4k" />);
  const buttons = container.querySelectorAll(".msg-actions button");
  expect(buttons.length).toBe(3);
});

test("MsgActions assist with tokens='2.4k': .msg-actions-tokens text starts with '2.4k'", () => {
  const { container } = render(<MsgActions side="assist" tokens="2.4k" />);
  const tag = container.querySelector(".msg-actions-tokens");
  expect(tag).toBeTruthy();
  expect(tag!.textContent?.startsWith("2.4k")).toBe(true);
});

test("MsgActions assist: .msg-actions-tokens contains <span class='unit'>tok</span>", () => {
  const { container } = render(<MsgActions side="assist" tokens="2.4k" />);
  const unit = container.querySelector(".msg-actions-tokens .unit");
  expect(unit).toBeTruthy();
  expect(unit!.textContent).toBe("tok");
});

test("MsgActions assist without tokens: .msg-actions-tokens not rendered", () => {
  const { container } = render(<MsgActions side="assist" />);
  const tag = container.querySelector(".msg-actions-tokens");
  expect(tag).toBeNull();
});

test("MsgActions assist with tokens='': .msg-actions-tokens not rendered", () => {
  const { container } = render(<MsgActions side="assist" tokens="" />);
  const tag = container.querySelector(".msg-actions-tokens");
  expect(tag).toBeNull();
});

// ─── MsgActions user side ────────────────────────────────────────────────────

test("MsgActions user: renders .is-user, 2 buttons with .lbl, no token tag", () => {
  const { container } = render(<MsgActions side="user" tokens="100" />);
  const node = container.querySelector(".msg-actions.is-user");
  expect(node).toBeTruthy();
  const buttons = container.querySelectorAll(".msg-actions button");
  expect(buttons.length).toBe(2);
  // each button contains a .lbl child
  buttons.forEach((b) => {
    expect(b.querySelector(".lbl")).toBeTruthy();
  });
  // user side must not render token tag even when tokens prop set
  expect(container.querySelector(".msg-actions-tokens")).toBeNull();
});

// ─── click handlers ──────────────────────────────────────────────────────────

test("MsgActions assist: clicking button[0] calls onCopy once", () => {
  let copyCalls = 0;
  const onCopy = () => {
    copyCalls++;
  };
  const { container } = render(
    <MsgActions side="assist" tokens="2.4k" onCopy={onCopy} />,
  );
  const buttons = container.querySelectorAll(".msg-actions button");
  fireEvent.click(buttons[0]);
  expect(copyCalls).toBe(1);
});

test("MsgActions assist: clicking button[1] calls onLike once", () => {
  let likeCalls = 0;
  const onLike = () => {
    likeCalls++;
  };
  const { container } = render(
    <MsgActions side="assist" tokens="2.4k" onLike={onLike} />,
  );
  const buttons = container.querySelectorAll(".msg-actions button");
  fireEvent.click(buttons[1]);
  expect(likeCalls).toBe(1);
});

test("MsgActions assist: clicking button[2] calls onDislike once", () => {
  let dislikeCalls = 0;
  const onDislike = () => {
    dislikeCalls++;
  };
  const { container } = render(
    <MsgActions side="assist" tokens="2.4k" onDislike={onDislike} />,
  );
  const buttons = container.querySelectorAll(".msg-actions button");
  fireEvent.click(buttons[2]);
  expect(dislikeCalls).toBe(1);
});
