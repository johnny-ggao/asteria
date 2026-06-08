import { render, fireEvent } from "@testing-library/react";
import { PageSkills } from "../PageSkills";

test("skills renders without crashing", () => {
  const { container } = render(<PageSkills onNav={() => {}} />);
  expect(container.firstChild).toBeTruthy();
});

test("skills has page-header with title 技能", () => {
  const { container } = render(<PageSkills onNav={() => {}} />);
  const title = container.querySelector(".page-title");
  expect(title).toBeTruthy();
  expect(title!.textContent).toContain("技能");
});

test("skills has upload button (no create skill UI)", () => {
  const { container } = render(<PageSkills onNav={() => {}} />);
  const uploadBtn = container.querySelector(".btn-primary");
  expect(uploadBtn).toBeTruthy();
  expect(uploadBtn!.textContent).toContain("上传技能");
});

test("skills has no create skill button", () => {
  const { container } = render(<PageSkills onNav={() => {}} />);
  const btns = Array.from(container.querySelectorAll("button"));
  const createBtn = btns.find(
    (b) => b.textContent?.includes("创建技能") || b.textContent?.includes("新建技能"),
  );
  expect(createBtn).toBeUndefined();
});

test("skills has category tabs", () => {
  const { container } = render(<PageSkills onNav={() => {}} />);
  const tabs = container.querySelectorAll(".conn-tab");
  expect(tabs.length).toBeGreaterThan(0);
  const tabTexts = Array.from(tabs).map((t) => t.textContent ?? "");
  expect(tabTexts.some((t) => t.includes("全部"))).toBe(true);
  expect(tabTexts.some((t) => t.includes("文档"))).toBe(true);
});

test("skills renders skill rows in .skill-list", () => {
  const { container } = render(<PageSkills onNav={() => {}} />);
  const list = container.querySelector(".skill-list");
  expect(list).toBeTruthy();
  const rows = container.querySelectorAll(".skill-row");
  expect(rows.length).toBeGreaterThan(0);
});

test("skills row has glyph, name, cat, desc and uninstall button", () => {
  const { container } = render(<PageSkills onNav={() => {}} />);
  const row = container.querySelector(".skill-row");
  expect(row).toBeTruthy();
  expect(row!.querySelector(".skill-row-glyph")).toBeTruthy();
  expect(row!.querySelector(".skill-row-name")).toBeTruthy();
  expect(row!.querySelector(".skill-row-cat")).toBeTruthy();
  expect(row!.querySelector(".skill-row-desc")).toBeTruthy();
  expect(row!.querySelector(".skill-row-uninstall")).toBeTruthy();
});

test("skills category tab click filters list", () => {
  const { container } = render(<PageSkills onNav={() => {}} />);
  const allRows = container.querySelectorAll(".skill-row").length;

  const tabs = container.querySelectorAll(".conn-tab");
  const designTab = Array.from(tabs).find((t) => t.textContent?.includes("设计")) as HTMLElement | undefined;
  expect(designTab).toBeTruthy();
  fireEvent.click(designTab!);
  const filteredRows = container.querySelectorAll(".skill-row").length;
  expect(filteredRows).toBeLessThan(allRows);
});

test("skills clicking a row opens detail modal", () => {
  const { container } = render(<PageSkills onNav={() => {}} />);
  expect(container.querySelector(".amod")).toBeNull();
  const row = container.querySelector<HTMLElement>(".skill-row");
  expect(row).toBeTruthy();
  fireEvent.click(row!);
  expect(container.querySelector(".amod")).toBeTruthy();
});

test("skills modal has expected structure: header body footer", () => {
  const { container } = render(<PageSkills onNav={() => {}} />);
  const row = container.querySelector<HTMLElement>(".skill-row");
  fireEvent.click(row!);
  const modal = container.querySelector(".amod");
  expect(modal).toBeTruthy();
  expect(modal!.querySelector(".pdraw-h")).toBeTruthy();
  expect(modal!.querySelector(".pdraw-body")).toBeTruthy();
  expect(modal!.querySelector(".pdraw-foot")).toBeTruthy();
});

test("skills modal closes on scrim click", () => {
  const { container } = render(<PageSkills onNav={() => {}} />);
  const row = container.querySelector<HTMLElement>(".skill-row");
  fireEvent.click(row!);
  expect(container.querySelector(".amod")).toBeTruthy();
  const scrim = container.querySelector<HTMLElement>(".amod-scrim");
  expect(scrim).toBeTruthy();
  fireEvent.click(scrim!);
  expect(container.querySelector(".amod")).toBeNull();
});

test("skills modal renders inside content area (not portal)", () => {
  const { container } = render(<PageSkills onNav={() => {}} />);
  const row = container.querySelector<HTMLElement>(".skill-row");
  fireEvent.click(row!);
  // modal should be a descendant of the component's container
  expect(container.querySelector(".amod-scrim")).toBeTruthy();
  expect(container.querySelector(".amod-skill")).toBeTruthy();
});

test("skills URL install button opens url install modal", () => {
  const { container } = render(<PageSkills onNav={() => {}} />);
  const urlBtn = Array.from(container.querySelectorAll("button")).find((b) =>
    b.textContent?.includes("URL 安装"),
  );
  expect(urlBtn).toBeTruthy();
  fireEvent.click(urlBtn!);
  expect(container.querySelector(".amod-url-install")).toBeTruthy();
});
