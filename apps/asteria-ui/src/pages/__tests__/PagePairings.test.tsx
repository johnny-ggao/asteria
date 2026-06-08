/**
 * PagePairings tests — TDD: write failing tests first.
 *
 * Tests assert user-visible structure using stable class-name contracts
 * from the design source (pages-rest.jsx PagePairings).
 *
 * Pairings: page-header + conn-summary + conn-tabs + pair-wrap with two
 * pair-section (待审核 / 已授权) + set2-list of set2-row.pair-row + pair-empty state.
 */

import { render, fireEvent } from "@testing-library/react";
import { PagePairings } from "../PagePairings";
import { RuntimeContext } from "../../runtime/runtimeContext";
import type { Agent } from "../../runtime/RuntimeProvider";

const BOOTSTRAP_AGENTS: Agent[] = [
  {
    id: "rc",
    name: "研发协作员",
    description: "帮你阅读代码库、写补丁、跑回归测试。",
    avatar: "glasses",
    model: "sonnet-4.5",
  },
  {
    id: "rs",
    name: "研究员",
    description: "联网搜索 + 文献查找，会标注信息来源。",
    avatar: "teal",
    model: "sonnet-4.5",
  },
  {
    id: "ds",
    name: "设计批评家",
    description: "看截图给 UI 反馈，口气直接，会给重写建议。",
    avatar: "purple",
    model: "opus-4",
  },
];

function renderWithBootstrapAgents() {
  return render(
    <RuntimeContext.Provider
      value={{
        apiClient: null,
        profile: null,
        agents: BOOTSTRAP_AGENTS,
        bootstrapped: true,
        bootstrapLoading: false,
        error: null,
        refreshBootstrap: async () => true,
      }}
    >
      <PagePairings onNav={() => {}} />
    </RuntimeContext.Provider>,
  );
}

test("pairings renders without crashing", () => {
  const { container } = render(<PagePairings onNav={() => {}} />);
  expect(container.firstChild).toBeTruthy();
});

test("pairings has page-header with title 配对授权", () => {
  const { container } = render(<PagePairings onNav={() => {}} />);
  const title = container.querySelector(".page-title");
  expect(title).toBeTruthy();
  expect(title!.textContent).toContain("配对授权");
});

test("pairings has .conn-summary with 3 stat groups", () => {
  const { container } = render(<PagePairings onNav={() => {}} />);
  const summary = container.querySelector(".conn-summary");
  expect(summary).toBeTruthy();
  const stats = summary!.querySelectorAll(".conn-stat");
  expect(stats.length).toBe(3);
});

test("pairings summary shows pending count (2), granted count (4), 24h", () => {
  const { container } = render(<PagePairings onNav={() => {}} />);
  const nums = Array.from(container.querySelectorAll(".conn-stat-num")).map(
    (el) => el.textContent,
  );
  // PAIR_PENDING.length = 2, PAIR_GRANTED.length = 4, "24h"
  expect(nums.some((n) => n === "2")).toBe(true);
  expect(nums.some((n) => n === "4")).toBe(true);
  expect(nums.some((n) => n === "24h")).toBe(true);
});

test("pairings has .conn-search with search input", () => {
  const { container } = render(<PagePairings onNav={() => {}} />);
  const search = container.querySelector(".conn-search");
  expect(search).toBeTruthy();
  const input = search!.querySelector(".conn-search-in");
  expect(input).toBeTruthy();
});

test("pairings has .conn-tabs with 全部 tab active initially", () => {
  const { container } = render(<PagePairings onNav={() => {}} />);
  const tabs = container.querySelectorAll(".conn-tab");
  expect(tabs.length).toBeGreaterThanOrEqual(4); // all + telegram + feishu + weixin
  const allTab = Array.from(tabs).find((t) => t.textContent?.includes("全部"));
  expect(allTab).toBeTruthy();
  expect(allTab!.classList.contains("is-active")).toBe(true);
});

test("pairings has .pair-wrap container", () => {
  const { container } = render(<PagePairings onNav={() => {}} />);
  const wrap = container.querySelector(".pair-wrap");
  expect(wrap).toBeTruthy();
});

test("pairings has two .pair-section elements (待审核 and 已授权)", () => {
  const { container } = render(<PagePairings onNav={() => {}} />);
  const sections = container.querySelectorAll(".pair-section");
  expect(sections.length).toBe(2);
});

test("pending section has header 待审核 and PAIR_PENDING rows", () => {
  const { container } = render(<PagePairings onNav={() => {}} />);
  const sections = container.querySelectorAll(".pair-section");
  const pendingSection = sections[0];
  expect(pendingSection.querySelector(".pair-h")?.textContent).toContain("待审核");
  const rows = pendingSection.querySelectorAll(".set2-row.pair-row");
  expect(rows.length).toBe(2); // PAIR_PENDING has 2 items
});

test("granted section has header 已授权 and PAIR_GRANTED rows", () => {
  const { container } = render(<PagePairings onNav={() => {}} />);
  const sections = container.querySelectorAll(".pair-section");
  const grantedSection = sections[1];
  expect(grantedSection.querySelector(".pair-h")?.textContent).toContain("已授权");
  const rows = grantedSection.querySelectorAll(".set2-row.pair-row");
  expect(rows.length).toBe(4); // PAIR_GRANTED has 4 items
});

test("granted rows render agent names from bootstrap agent ids", () => {
  const { container } = renderWithBootstrapAgents();
  const grantedSection = container.querySelectorAll(".pair-section")[1];
  const chips = Array.from(grantedSection.querySelectorAll(".chip")).map(
    (el) => el.textContent?.trim(),
  );

  expect(chips).toEqual(["研究员", "研发协作员", "设计批评家", "研发协作员"]);
  expect(chips).not.toContain("shopify");
  expect(chips).not.toContain("ecom");
  expect(chips).not.toContain("vibe");
  expect(chips).not.toContain("accio");
});

test("pair-row has PairChannelGlyph (.pair-row-ch), name+meta, agent chip, actions", () => {
  const { container } = render(<PagePairings onNav={() => {}} />);
  const row = container.querySelector(".set2-row.pair-row");
  expect(row).toBeTruthy();
  expect(row!.querySelector(".pair-row-ch")).toBeTruthy();
  expect(row!.querySelector(".set2-row-name")).toBeTruthy();
  expect(row!.querySelector(".set2-row-meta")).toBeTruthy();
  expect(row!.querySelector(".pair-actions")).toBeTruthy();
});

test("pending pair-row has 拒绝 and 通过 buttons", () => {
  const { container } = render(<PagePairings onNav={() => {}} />);
  const pendingSection = container.querySelectorAll(".pair-section")[0];
  const row = pendingSection.querySelector<HTMLElement>(".set2-row.pair-row");
  expect(row).toBeTruthy();
  const btns = Array.from(row!.querySelectorAll("button"));
  expect(btns.some((b) => b.textContent?.includes("拒绝"))).toBe(true);
  expect(btns.some((b) => b.textContent?.includes("通过"))).toBe(true);
});

test("granted pair-row has 撤销 button", () => {
  const { container } = render(<PagePairings onNav={() => {}} />);
  const grantedSection = container.querySelectorAll(".pair-section")[1];
  const row = grantedSection.querySelector<HTMLElement>(".set2-row.pair-row");
  expect(row).toBeTruthy();
  const btns = Array.from(row!.querySelectorAll("button"));
  expect(btns.some((b) => b.textContent?.includes("撤销"))).toBe(true);
});

test("channel tab click filters granted rows", () => {
  const { container } = render(<PagePairings onNav={() => {}} />);
  const allRows = container.querySelectorAll(".pair-section:last-child .set2-row.pair-row").length;

  const tabs = container.querySelectorAll(".conn-tab");
  // Click 微信 (weixin) tab — only 1 granted row from weixin (Tomás Ruiz)
  const weixinTab = Array.from(tabs).find((t) =>
    t.textContent?.includes("微信"),
  ) as HTMLElement | undefined;
  expect(weixinTab).toBeTruthy();
  fireEvent.click(weixinTab!);

  const filteredRows = container.querySelectorAll(
    ".pair-section:last-child .set2-row.pair-row",
  ).length;
  expect(filteredRows).toBeLessThan(allRows);
  expect(filteredRows).toBe(1); // only Tomás Ruiz from weixin
});

test("empty state shows .pair-empty when no matches", () => {
  const { container } = render(<PagePairings onNav={() => {}} />);
  const input = container.querySelector<HTMLInputElement>(".conn-search-in");
  expect(input).toBeTruthy();
  // Search for something that doesn't match any pairing
  fireEvent.change(input!, { target: { value: "xxxnonexistent" } });

  const emptyEls = container.querySelectorAll(".pair-empty");
  expect(emptyEls.length).toBeGreaterThan(0);
});

test("pair-empty has pair-empty-t and pair-empty-s text", () => {
  const { container } = render(<PagePairings onNav={() => {}} />);
  const input = container.querySelector<HTMLInputElement>(".conn-search-in");
  fireEvent.change(input!, { target: { value: "xxxnonexistent" } });

  const empty = container.querySelector(".pair-empty");
  expect(empty).toBeTruthy();
  expect(empty!.querySelector(".pair-empty-t")).toBeTruthy();
  expect(empty!.querySelector(".pair-empty-s")).toBeTruthy();
});

test("pair-row-ch renders the channel brand glyph (SVG)", () => {
  const { container } = render(<PagePairings onNav={() => {}} />);
  const glyph = container.querySelector(".pair-row-ch");
  expect(glyph).toBeTruthy();
  // The glyph should contain an SVG from CHAN_DEFS
  expect(glyph!.querySelector("svg") || glyph!.textContent !== "").toBeTruthy();
});

test("granted pair-row has agent chip (no 最后活跃 — field removed in OQ-4)", () => {
  const { container } = render(<PagePairings onNav={() => {}} />);
  const grantedSection = container.querySelectorAll(".pair-section")[1];
  const row = grantedSection.querySelector(".set2-row.pair-row");
  expect(row).toBeTruthy();
  // chip is rendered directly in the row (no pair-row-side wrapper)
  expect(row!.querySelector(".chip")).toBeTruthy();
  // pair-row-last (最后活跃) must be absent — field does not exist in PairingSchema
  expect(row!.querySelector(".pair-row-last")).toBeNull();
  expect(row!.textContent).not.toContain("最后活跃");
});
