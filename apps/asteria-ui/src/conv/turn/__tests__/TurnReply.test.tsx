import { expect, test } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import { TurnReply } from "../TurnReply";

test("renders markdown reply as parsed elements", () => {
  const { container } = render(
    <TurnReply text={"# Title\n\n- item one\n- item two\n\n```ts\nconst x=1;\n```"} status="done" />
  );
  expect(container.querySelector(".msg-assist-body h1")).not.toBeNull();
  expect(container.querySelectorAll(".msg-assist-body li").length).toBe(2);
  expect(container.querySelector(".msg-assist-body pre")).not.toBeNull();
  expect(container.querySelector(".msg-assist-body > p")?.textContent ?? "").not.toContain("# Title");
});

test("renders memory-used indicator without leaking raw values", () => {
  const { container } = render(
    <TurnReply text="已处理。" status="done" memoryKeys={["pref.theme", "pref.locale"]} />
  );
  expect(container.textContent).toContain("使用了 2 条记忆");
  expect(container.textContent).not.toContain("dark");
});

test("external link confirmation uses localized copy", () => {
  const { container } = render(
    <TurnReply text="链接：https://shop.jd.com/jdm/home" status="done" />
  );
  const link = container.querySelector('[data-streamdown="link"]');
  expect(link).not.toBeNull();

  fireEvent.click(link as Element);

  expect(screen.getByText("打开外部链接？")).not.toBeNull();
  expect(screen.getByText("你将打开一个外部网站，请确认链接来源可信。")).not.toBeNull();
  const buttons = Array.from(container.querySelectorAll("button")).map((button) =>
    button.textContent?.trim()
  );
  expect(buttons).toContain("复制链接");
  expect(buttons).toContain("打开链接");
});
