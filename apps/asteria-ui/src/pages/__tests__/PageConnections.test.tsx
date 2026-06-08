/**
 * PageConnections tests — TDD step 1: write failing tests first.
 *
 * Tests assert user-visible structure and behavior.
 * We test against stable class-name contracts from the design source.
 */

import { render, fireEvent } from "@testing-library/react";
import { PageConnections } from "../PageConnections";

test("connections renders without crashing", () => {
  const { container } = render(<PageConnections onNav={() => {}} />);
  expect(container.firstChild).toBeTruthy();
});

test("connections has page-header with title 连接", () => {
  const { container } = render(<PageConnections onNav={() => {}} />);
  const title = container.querySelector(".page-title");
  expect(title).toBeTruthy();
  expect(title!.textContent).toContain("连接");
});

test("connections has 浏览市场 and 添加 MCP buttons in header", () => {
  const { container } = render(<PageConnections onNav={() => {}} />);
  const btns = Array.from(container.querySelectorAll("button"));
  const browse = btns.find((b) => b.textContent?.includes("浏览市场"));
  const add = btns.find((b) => b.textContent?.includes("添加 MCP"));
  expect(browse).toBeTruthy();
  expect(add).toBeTruthy();
});

test("connections has .conn-summary with 3 stat groups", () => {
  const { container } = render(<PageConnections onNav={() => {}} />);
  const summary = container.querySelector(".conn-summary");
  expect(summary).toBeTruthy();
  const stats = summary!.querySelectorAll(".conn-stat");
  expect(stats.length).toBe(3);
});

test("connections summary shows correct counts (3 ok, 1 pending, 8 total)", () => {
  const { container } = render(<PageConnections onNav={() => {}} />);
  const nums = Array.from(container.querySelectorAll(".conn-stat-num")).map(
    (el) => el.textContent,
  );
  expect(nums).toContain("3");
  expect(nums).toContain("1");
  expect(nums).toContain("8");
});

test("connections has .conn-search with search input", () => {
  const { container } = render(<PageConnections onNav={() => {}} />);
  const search = container.querySelector(".conn-search");
  expect(search).toBeTruthy();
  const input = search!.querySelector(".conn-search-in");
  expect(input).toBeTruthy();
});

test("connections has .conn-tabs with 全部, 开发, 沟通, 文档, 设计 tabs", () => {
  const { container } = render(<PageConnections onNav={() => {}} />);
  const tabs = container.querySelectorAll(".conn-tab");
  expect(tabs.length).toBeGreaterThanOrEqual(5);
  const texts = Array.from(tabs).map((t) => t.textContent ?? "");
  expect(texts.some((t) => t.includes("全部"))).toBe(true);
  expect(texts.some((t) => t.includes("开发"))).toBe(true);
  expect(texts.some((t) => t.includes("沟通"))).toBe(true);
  expect(texts.some((t) => t.includes("文档"))).toBe(true);
  expect(texts.some((t) => t.includes("设计"))).toBe(true);
});

test("connections has .conn-grid with ConnCards", () => {
  const { container } = render(<PageConnections onNav={() => {}} />);
  const grid = container.querySelector(".conn-grid");
  expect(grid).toBeTruthy();
  const cards = grid!.querySelectorAll(".conn-card:not(.conn-card-add)");
  expect(cards.length).toBeGreaterThan(0);
});

test("connections has .conn-card-add add button in grid", () => {
  const { container } = render(<PageConnections onNav={() => {}} />);
  const addCard = container.querySelector(".conn-card-add");
  expect(addCard).toBeTruthy();
  expect(addCard!.textContent).toContain("添加新连接");
});

test("connections card has mark, status chip, name, desc, foot", () => {
  const { container } = render(<PageConnections onNav={() => {}} />);
  const card = container.querySelector(".conn-card:not(.conn-card-add)");
  expect(card).toBeTruthy();
  expect(card!.querySelector(".conn-card-mark")).toBeTruthy();
  expect(card!.querySelector(".conn-card-name")).toBeTruthy();
  expect(card!.querySelector(".conn-card-desc")).toBeTruthy();
  expect(card!.querySelector(".conn-card-foot")).toBeTruthy();
});

test("connections status-ok card has chip-success", () => {
  const { container } = render(<PageConnections onNav={() => {}} />);
  const okCard = container.querySelector(".conn-card.status-ok");
  expect(okCard).toBeTruthy();
  expect(okCard!.querySelector(".chip-success")).toBeTruthy();
});

test("connections status-off card has conn-chip-off", () => {
  const { container } = render(<PageConnections onNav={() => {}} />);
  const offCard = container.querySelector(".conn-card.status-off");
  expect(offCard).toBeTruthy();
  expect(offCard!.querySelector(".conn-chip-off")).toBeTruthy();
});

test("clicking a ConnCard opens .pdraw drawer with is-open", () => {
  const { container } = render(<PageConnections onNav={() => {}} />);
  // Before click: pdraw exists but not is-open
  const drawerBefore = container.querySelector(".pdraw.is-open");
  expect(drawerBefore).toBeNull();

  const card = container.querySelector<HTMLElement>(".conn-card:not(.conn-card-add)");
  expect(card).toBeTruthy();
  fireEvent.click(card!);

  const drawerAfter = container.querySelector(".pdraw.is-open");
  expect(drawerAfter).toBeTruthy();
});

test("open ConnDrawer has pdraw-h, pdraw-body, pdraw-foot structure", () => {
  const { container } = render(<PageConnections onNav={() => {}} />);
  const card = container.querySelector<HTMLElement>(".conn-card:not(.conn-card-add)");
  fireEvent.click(card!);

  const drawer = container.querySelector(".pdraw.is-open");
  expect(drawer).toBeTruthy();
  expect(drawer!.querySelector(".pdraw-h")).toBeTruthy();
  expect(drawer!.querySelector(".pdraw-body")).toBeTruthy();
  expect(drawer!.querySelector(".pdraw-foot")).toBeTruthy();
});

test("open ConnDrawer has pdraw-scrim.is-open", () => {
  const { container } = render(<PageConnections onNav={() => {}} />);
  const card = container.querySelector<HTMLElement>(".conn-card:not(.conn-card-add)");
  fireEvent.click(card!);
  expect(container.querySelector(".pdraw-scrim.is-open")).toBeTruthy();
});

test("clicking scrim closes the drawer", () => {
  const { container } = render(<PageConnections onNav={() => {}} />);
  const card = container.querySelector<HTMLElement>(".conn-card:not(.conn-card-add)");
  fireEvent.click(card!);
  expect(container.querySelector(".pdraw.is-open")).toBeTruthy();

  const scrim = container.querySelector<HTMLElement>(".pdraw-scrim.is-open");
  expect(scrim).toBeTruthy();
  fireEvent.click(scrim!);

  expect(container.querySelector(".pdraw.is-open")).toBeNull();
});

test("category tab click filters cards", () => {
  const { container } = render(<PageConnections onNav={() => {}} />);
  const allCards = container.querySelectorAll(".conn-card:not(.conn-card-add)").length;

  const tabs = container.querySelectorAll(".conn-tab");
  const designTab = Array.from(tabs).find((t) =>
    t.textContent?.includes("设计"),
  ) as HTMLElement | undefined;
  expect(designTab).toBeTruthy();
  fireEvent.click(designTab!);

  const filteredCards = container.querySelectorAll(".conn-card:not(.conn-card-add)").length;
  expect(filteredCards).toBeLessThan(allCards);
});

test("search input filters cards", () => {
  const { container } = render(<PageConnections onNav={() => {}} />);
  const input = container.querySelector<HTMLInputElement>(".conn-search-in");
  expect(input).toBeTruthy();
  fireEvent.change(input!, { target: { value: "GitHub" } });

  const cards = container.querySelectorAll(".conn-card:not(.conn-card-add)");
  expect(cards.length).toBe(1);
  expect(cards[0].querySelector(".conn-card-name")!.textContent).toContain("GitHub");
});

test("ConnDrawer renders inside content area (not portal, path A)", () => {
  const { container } = render(<PageConnections onNav={() => {}} />);
  // drawer should be a descendant of the rendered component
  expect(container.querySelector(".pdraw")).toBeTruthy();
});
