/**
 * AgentCard — plugin-source rendering (ADR-0015 stage 2).
 *
 * A plugin-contributed agent is read-only: it shows a "插件" badge and hides the
 * delete menu; a user agent keeps the delete menu and shows no plugin badge.
 */

import { render } from "@testing-library/react";
import { expect, test } from "bun:test";
import { AgentCard, type AgentData } from "../AgentCard";

const BASE: AgentData = {
  id: "a",
  name: "Alpha",
  desc: "d",
  avatar: "teal",
  model: "m",
  tools: 1,
};

function renderCard(agent: AgentData) {
  return render(
    <AgentCard
      agent={agent}
      onNav={() => {}}
      onDelete={() => {}}
      menuOpen={null}
      onMenuToggle={() => {}}
    />,
  );
}

test("plugin agent shows badge and hides the delete menu", () => {
  const { container } = renderCard({ ...BASE, source: "plugin" });
  expect(container.querySelector(".badge-plugin")).toBeTruthy();
  expect(container.textContent).toContain("插件");
  expect(container.querySelector(".acard-menu-wrap")).toBeNull();
});

test("user agent keeps the delete menu and shows no plugin badge", () => {
  const { container } = renderCard({ ...BASE, source: "user" });
  expect(container.querySelector(".badge-plugin")).toBeNull();
  expect(container.querySelector(".acard-menu-wrap")).toBeTruthy();
});

test("absent source defaults to user behaviour (delete menu present)", () => {
  const { container } = renderCard(BASE);
  expect(container.querySelector(".badge-plugin")).toBeNull();
  expect(container.querySelector(".acard-menu-wrap")).toBeTruthy();
});

// ADR-0015 stage 3: a worker-only plugin agent (not standalone) is a worker —
// it shows the 下属 badge instead of 插件.
test("worker-only plugin agent shows the 下属 badge, not 插件", () => {
  const { container } = renderCard({ ...BASE, source: "plugin", workerOnly: true });
  expect(container.querySelector(".badge-worker")).toBeTruthy();
  expect(container.textContent).toContain("下属");
  expect(container.querySelector(".badge-plugin")).toBeNull();
});

test("standalone plugin agent keeps the 插件 badge, not the worker badge", () => {
  const { container } = renderCard({ ...BASE, source: "plugin", workerOnly: false });
  expect(container.querySelector(".badge-plugin")).toBeTruthy();
  expect(container.querySelector(".badge-worker")).toBeNull();
});
