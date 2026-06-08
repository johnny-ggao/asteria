import { render, fireEvent } from "@testing-library/react";
import { PageHistory } from "../PageHistory";

test("history renders without crashing", () => {
  const { container } = render(<PageHistory onNav={() => {}} />);
  expect(container.firstChild).toBeTruthy();
});

test("history has .hist-shell root", () => {
  const { container } = render(<PageHistory onNav={() => {}} />);
  expect(container.querySelector(".hist-shell")).toBeTruthy();
});

test("history has left rail with filter sections", () => {
  const { container } = render(<PageHistory onNav={() => {}} />);
  expect(container.querySelector(".hist-rail")).toBeTruthy();
  expect(container.querySelector(".hist-rail-search")).toBeTruthy();
  expect(container.querySelector(".hist-rail-section")).toBeTruthy();
});

test("history rail has scope buttons: 全部 置顶 归档", () => {
  const { container } = render(<PageHistory onNav={() => {}} />);
  const items = container.querySelectorAll(".hist-rail-item");
  const texts = Array.from(items).map((el) => el.textContent ?? "");
  expect(texts.some((t) => t.includes("全部"))).toBe(true);
  expect(texts.some((t) => t.includes("置顶"))).toBe(true);
  expect(texts.some((t) => t.includes("归档"))).toBe(true);
});

test("history has main area with page title", () => {
  const { container } = render(<PageHistory onNav={() => {}} />);
  expect(container.querySelector(".hist-main")).toBeTruthy();
  const title = container.querySelector(".page-title");
  expect(title).toBeTruthy();
  expect(title!.textContent).toContain("历史");
});

test("history shows cards in grouped sections", () => {
  const { container } = render(<PageHistory onNav={() => {}} />);
  expect(container.querySelector(".hist-section")).toBeTruthy();
  const cards = container.querySelectorAll(".hist-card");
  expect(cards.length).toBeGreaterThan(0);
});

test("history cards have required elements", () => {
  const { container } = render(<PageHistory onNav={() => {}} />);
  const card = container.querySelector(".hist-card");
  expect(card).toBeTruthy();
  expect(card!.querySelector(".hist-card-time")).toBeTruthy();
  expect(card!.querySelector(".hist-card-mark")).toBeTruthy();
  expect(card!.querySelector(".hist-card-body")).toBeTruthy();
  expect(card!.querySelector(".hist-card-title")).toBeTruthy();
  expect(card!.querySelector(".hist-card-preview")).toBeTruthy();
  expect(card!.querySelector(".hist-card-foot")).toBeTruthy();
});

test("history search filters cards", () => {
  const { container } = render(<PageHistory onNav={() => {}} />);
  const input = container.querySelector<HTMLInputElement>(".hist-rail-search input");
  expect(input).toBeTruthy();
  const allCards = container.querySelectorAll(".hist-card").length;
  fireEvent.change(input!, { target: { value: "Q2 周报" } });
  const filteredCards = container.querySelectorAll(".hist-card").length;
  expect(filteredCards).toBeLessThan(allCards);
  expect(filteredCards).toBe(1);
});

test("history scope filter shows only pinned when clicked", () => {
  const { container } = render(<PageHistory onNav={() => {}} />);
  const items = container.querySelectorAll(".hist-rail-item");
  const pinnedBtn = Array.from(items).find((el) =>
    el.textContent?.includes("置顶"),
  ) as HTMLElement | undefined;
  expect(pinnedBtn).toBeTruthy();
  fireEvent.click(pinnedBtn!);
  const cards = container.querySelectorAll(".hist-card");
  expect(cards.length).toBeGreaterThan(0);
  // all visible cards should be pinned (have chip-brand chip)
  cards.forEach((card) => {
    expect(card.querySelector(".chip-brand")).toBeTruthy();
  });
});

test("history shows empty state when no match", () => {
  const { container } = render(<PageHistory onNav={() => {}} />);
  const input = container.querySelector<HTMLInputElement>(".hist-rail-search input");
  fireEvent.change(input!, { target: { value: "绝对不存在的搜索词zzz" } });
  expect(container.querySelector(".hist-empty")).toBeTruthy();
});

test("history cards navigate to the conversation hash when clicked", () => {
  const { container } = render(<PageHistory onNav={() => {}} />);
  const card = container.querySelector<HTMLAnchorElement>(".hist-card");
  expect(card).toBeTruthy();
  // href carries the conversation id so the conv route can load that history
  // (App.tsx parses #conv?c=<id> and seeds PageConv's conversationId).
  expect(card!.getAttribute("href")).toMatch(/^#conv\?c=/);
  fireEvent.click(card!);
  expect(window.location.hash).toMatch(/^#conv\?c=/);
});

test("history rail shows agent dot colors", () => {
  const { container } = render(<PageHistory onNav={() => {}} />);
  const dots = container.querySelectorAll(".hist-rail-dot");
  expect(dots.length).toBeGreaterThan(0);
});

test("history rail foot shows stats", () => {
  const { container } = render(<PageHistory onNav={() => {}} />);
  const foot = container.querySelector(".hist-rail-foot");
  expect(foot).toBeTruthy();
  expect(foot!.textContent).toContain("对话");
  expect(foot!.textContent).toContain("字");
});
