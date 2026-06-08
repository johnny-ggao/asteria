import { render, screen, fireEvent } from "@testing-library/react";
import { PageSettings } from "../PageSettings";

test("settings shows only the 5 retained sections", () => {
  const { container } = render(<PageSettings onNav={() => {}} />);
  // Nav labels are in .ed2-nav-l; check each is present
  const navLabels = Array.from(
    container.querySelectorAll(".ed2-nav-l"),
  ).map((el) => el.textContent ?? "");
  for (const s of ["通用", "模型", "记忆", "MCP 服务器", "浏览器"]) {
    expect(navLabels.some((t) => t.includes(s))).toBe(true);
  }
  expect(navLabels.some((t) => t === "通知")).toBe(false);
  expect(navLabels.some((t) => t === "隐私")).toBe(false);
  expect(navLabels.some((t) => t === "快捷键")).toBe(false);
  expect(navLabels.some((t) => t === "关于")).toBe(false);
});

test("settings renders .ed2.set2 root", () => {
  const { container } = render(<PageSettings onNav={() => {}} />);
  const root = container.querySelector(".ed2.set2");
  expect(root).toBeTruthy();
});

test("settings has ed2-nav with 5 nav items", () => {
  const { container } = render(<PageSettings onNav={() => {}} />);
  const navItems = container.querySelectorAll(".ed2-nav-item");
  expect(navItems.length).toBe(5);
});

test("settings switches to models section on click", () => {
  const { container } = render(<PageSettings onNav={() => {}} />);
  const navItems = container.querySelectorAll(".ed2-nav-item");
  // click Models nav item
  const modelsBtn = Array.from(navItems).find(
    (el) => el.textContent?.includes("模型"),
  );
  expect(modelsBtn).toBeTruthy();
  fireEvent.click(modelsBtn!);
  // models section renders provider list
  expect(container.querySelector(".set2-list")).toBeTruthy();
});

test("settings general section has theme segmented control", () => {
  const { container } = render(<PageSettings onNav={() => {}} />);
  // general is default section
  const seg = container.querySelector(".seg.seg-lg, .seg-lg");
  expect(seg).toBeTruthy();
});

test("settings general section has language selector", () => {
  render(<PageSettings onNav={() => {}} />);
  const langSelect = screen.getByText("中文");
  expect(langSelect).toBeTruthy();
});
