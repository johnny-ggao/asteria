import { render, screen, fireEvent } from "@testing-library/react";
import { PageAgents } from "../PageAgents";

test("agents renders card grid", () => {
  const { container } = render(<PageAgents onNav={() => {}} />);
  expect(container.querySelector(".agents-grid")).toBeTruthy();
});

test("agents grid contains new-agent card", () => {
  const { container } = render(<PageAgents onNav={() => {}} />);
  const newCard = container.querySelector(".acard-new");
  expect(newCard).toBeTruthy();
});

test("agents grid contains agent cards with names", () => {
  const { container } = render(<PageAgents onNav={() => {}} />);
  const cards = container.querySelectorAll(".acard.acard-v2");
  expect(cards.length).toBeGreaterThan(0);
  // each v2 card has a name
  cards.forEach((card) => {
    expect(card.querySelector(".acard-name")).toBeTruthy();
  });
});

test("agents page has header with title", () => {
  const { container } = render(<PageAgents onNav={() => {}} />);
  const header = container.querySelector(".agents-header");
  expect(header).toBeTruthy();
  const title = container.querySelector(".page-title");
  expect(title).toBeTruthy();
  expect(title!.textContent).toContain("智能体");
});

test("agents page has new button that calls onNav with editor", () => {
  const onNav = jest.fn ? jest.fn() : (() => { (onNav as { calls?: unknown[] }).calls = []; return (id: string) => { (onNav as { calls?: unknown[] }).calls!.push(id); }; })();
  let navCalls: string[] = [];
  const { container } = render(
    <PageAgents onNav={(id) => { navCalls.push(id as string); }} />,
  );
  const newBtn = container.querySelector(".btn.btn-primary");
  expect(newBtn).toBeTruthy();
  fireEvent.click(newBtn!);
  expect(navCalls).toContain("editor");
});

test("agents page has search pill", () => {
  const { container } = render(<PageAgents onNav={() => {}} />);
  expect(container.querySelector(".search-pill")).toBeTruthy();
});

test("agents have pixel avatar", () => {
  const { container } = render(<PageAgents onNav={() => {}} />);
  // PixelAvatar renders as .pxava
  const avatars = container.querySelectorAll(".pxava");
  expect(avatars.length).toBeGreaterThan(0);
});
