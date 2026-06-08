import { render, screen } from "@testing-library/react";
import { Sidebar } from "../Sidebar";

test("renders 7 visible nav items (editor hidden) plus settings", () => {
  render(
    <Sidebar active="conv" onNav={() => {}} onCollapse={() => {}} />,
  );
  // editor is hidden; 7 visible nav items + settings = 8 sb-items total
  const items = document.querySelectorAll(".sb-item");
  expect(items.length).toBe(8);
});

test("sidebar does not include standalone 技能 nav item", () => {
  render(
    <Sidebar active="conv" onNav={() => {}} onCollapse={() => {}} />,
  );
  const labels = Array.from(document.querySelectorAll(".sb-nav .sb-item span")).map(
    (n) => n.textContent,
  );
  expect(labels).not.toContain("技能");
  expect(labels).toContain("插件");
});

test("active nav item has sb-item-active class", () => {
  render(
    <Sidebar active="agents" onNav={() => {}} onCollapse={() => {}} />,
  );
  const activeItem = document.querySelector(".sb-item-active");
  expect(activeItem).toBeTruthy();
  expect(activeItem?.textContent).toContain("智能体");
});

test("settings is active when active prop is settings", () => {
  render(
    <Sidebar active="settings" onNav={() => {}} onCollapse={() => {}} />,
  );
  const activeItem = document.querySelector(".sb-item-active");
  expect(activeItem).toBeTruthy();
  expect(activeItem?.textContent).toContain("设置");
});

// --- Shell defect fix tests ---

test("sb-collapse button lives in sidebar for browser dev hover reveal", () => {
  const { container } = render(
    <Sidebar active="conv" onNav={() => {}} onCollapse={() => {}} />,
  );
  const sidebar = container.querySelector(".sidebar");
  const collapse = sidebar?.querySelector(".sb-collapse");
  expect(sidebar).toBeTruthy();
  expect(collapse).toBeTruthy();
});

test("sb-bottom exists in sidebar for settings pinning (direct structure check)", () => {
  const { container } = render(
    <Sidebar active="conv" onNav={() => {}} onCollapse={() => {}} />,
  );
  const sidebar = container.querySelector(".sidebar");
  expect(sidebar).toBeTruthy();
  // sb-bottom must be a sibling-level child of sidebar (not nested inside sb-nav)
  const sbBottom = container.querySelector(".sb-bottom");
  expect(sbBottom).toBeTruthy();
  // sb-bottom must NOT be inside sb-nav (would cause it to grow with nav, not pin to bottom)
  const sbNav = container.querySelector(".sb-nav");
  expect(sbNav?.contains(sbBottom)).toBe(false);
  // sb-bottom must contain the settings link
  const settingsLink = sbBottom?.querySelector(".sb-item");
  expect(settingsLink).toBeTruthy();
  expect(settingsLink?.textContent).toContain("设置");
});
