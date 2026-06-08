import { render, fireEvent } from "@testing-library/react";
import { PageSchedules } from "../PageSchedules";

test("schedules renders without crashing", () => {
  const { container } = render(<PageSchedules onNav={() => {}} />);
  expect(container.firstChild).toBeTruthy();
});

test("schedules has page-header with title 定时任务", () => {
  const { container } = render(<PageSchedules onNav={() => {}} />);
  const title = container.querySelector(".page-title");
  expect(title).toBeTruthy();
  expect(title!.textContent).toContain("定时任务");
});

test("schedules has new task button", () => {
  const { container } = render(<PageSchedules onNav={() => {}} />);
  const btn = container.querySelector(".btn-primary");
  expect(btn).toBeTruthy();
  expect(btn!.textContent).toContain("新建任务");
});

test("schedules has stat summary bar", () => {
  const { container } = render(<PageSchedules onNav={() => {}} />);
  const summary = container.querySelector(".conn-summary");
  expect(summary).toBeTruthy();
  const stats = container.querySelectorAll(".conn-stat");
  expect(stats.length).toBeGreaterThan(0);
  const summaryText = summary!.textContent ?? "";
  expect(summaryText).toContain("运行中");
});

test("schedules has category tabs", () => {
  const { container } = render(<PageSchedules onNav={() => {}} />);
  const tabs = container.querySelectorAll(".conn-tab");
  expect(tabs.length).toBeGreaterThan(0);
  const tabTexts = Array.from(tabs).map((t) => t.textContent ?? "");
  expect(tabTexts.some((t) => t.includes("全部"))).toBe(true);
  expect(tabTexts.some((t) => t.includes("运行中"))).toBe(true);
  expect(tabTexts.some((t) => t.includes("已暂停"))).toBe(true);
});

test("schedules has sched-list with sched-rows", () => {
  const { container } = render(<PageSchedules onNav={() => {}} />);
  const list = container.querySelector(".sched-list");
  expect(list).toBeTruthy();
  const rows = container.querySelectorAll(".sched-row");
  expect(rows.length).toBeGreaterThan(0);
});

test("schedules row has required elements", () => {
  const { container } = render(<PageSchedules onNav={() => {}} />);
  const row = container.querySelector(".sched-row");
  expect(row).toBeTruthy();
  expect(row!.querySelector(".sched-row-mark")).toBeTruthy();
  expect(row!.querySelector(".sched-row-main")).toBeTruthy();
  expect(row!.querySelector(".sched-row-name")).toBeTruthy();
  expect(row!.querySelector(".sched-row-desc")).toBeTruthy();
  expect(row!.querySelector(".sched-row-caret")).toBeTruthy();
});

test("schedules paused row has is-paused class", () => {
  const { container } = render(<PageSchedules onNav={() => {}} />);
  const paused = container.querySelector(".sched-row.is-paused");
  expect(paused).toBeTruthy();
});

test("schedules search input filters rows", () => {
  const { container } = render(<PageSchedules onNav={() => {}} />);
  const input = container.querySelector<HTMLInputElement>(".conn-summary input");
  expect(input).toBeTruthy();
  const allRows = container.querySelectorAll(".sched-row").length;
  fireEvent.change(input!, { target: { value: "周报草稿" } });
  const filteredRows = container.querySelectorAll(".sched-row").length;
  expect(filteredRows).toBeLessThan(allRows);
  expect(filteredRows).toBeGreaterThan(0);
});

test("schedules tab filter shows only active items", () => {
  const { container } = render(<PageSchedules onNav={() => {}} />);
  const tabs = container.querySelectorAll(".conn-tab");
  const pausedTab = Array.from(tabs).find((t) => t.textContent?.includes("已暂停")) as HTMLElement | undefined;
  expect(pausedTab).toBeTruthy();
  fireEvent.click(pausedTab!);
  const rows = container.querySelectorAll(".sched-row");
  expect(rows.length).toBeGreaterThan(0);
  rows.forEach((row) => {
    expect(row.classList.contains("is-paused")).toBe(true);
  });
});

test("schedules clicking a row opens schedule editor", () => {
  const { container } = render(<PageSchedules onNav={() => {}} />);
  const row = container.querySelector<HTMLElement>(".sched-row");
  expect(row).toBeTruthy();
  // Before click, list view is shown
  expect(container.querySelector(".sched-list")).toBeTruthy();
  fireEvent.click(row!);
  // After click, editor view is shown (ed2 class)
  expect(container.querySelector(".ed2")).toBeTruthy();
  expect(container.querySelector(".sched-list")).toBeNull();
});

test("schedules editor has back button and breadcrumb", () => {
  const { container } = render(<PageSchedules onNav={() => {}} />);
  const row = container.querySelector<HTMLElement>(".sched-row");
  fireEvent.click(row!);
  const bar = container.querySelector(".ed2-bar");
  expect(bar).toBeTruthy();
  const crumb = container.querySelector(".ed2-crumb");
  expect(crumb).toBeTruthy();
  expect(crumb!.textContent).toContain("定时任务");
});

test("schedules editor back button returns to list", () => {
  const { container } = render(<PageSchedules onNav={() => {}} />);
  const row = container.querySelector<HTMLElement>(".sched-row");
  fireEvent.click(row!);
  expect(container.querySelector(".ed2")).toBeTruthy();
  // find back button (btn-icon in ed2-bar)
  const backBtn = container.querySelector<HTMLElement>(".ed2-bar .btn-icon");
  expect(backBtn).toBeTruthy();
  fireEvent.click(backBtn!);
  expect(container.querySelector(".sched-list")).toBeTruthy();
  expect(container.querySelector(".ed2")).toBeNull();
});
