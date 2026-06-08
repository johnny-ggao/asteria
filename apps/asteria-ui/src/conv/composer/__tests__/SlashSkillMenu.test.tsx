/**
 * SlashSkillMenu.test.tsx — Phase 05 Plan 05-11 Gap 4.
 *
 * Covers keyboard navigation (ArrowUp/Down/Enter/Tab/Escape) and click select.
 */

import { describe, it, expect, beforeEach, mock } from "bun:test";
import { render, screen, fireEvent } from "@testing-library/react";
import { SlashSkillMenu } from "../SlashSkillMenu";
import type { SkillChipData } from "../SkillChip";

const SKILLS: SkillChipData[] = [
  { name: "audit", label: "安全审计" },
  { name: "format", label: "格式化" },
  { name: "refactor", label: "代码重构" },
];

const onSelect = mock((_s: SkillChipData) => {});
const onClose = mock(() => {});

beforeEach(() => {
  onSelect.mockReset();
  onClose.mockReset();
});

describe("SlashSkillMenu", () => {
  it("renders null when filtered list is empty (no skills)", () => {
    const { container } = render(
      <SlashSkillMenu query="" skills={[]} onSelect={onSelect} onClose={onClose} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders all skills when query is empty and 1st row is highlighted by default", () => {
    render(
      <SlashSkillMenu query="" skills={SKILLS} onSelect={onSelect} onClose={onClose} />,
    );
    const options = screen.getAllByRole("option");
    expect(options.length).toBe(3);
    expect(options[0]?.className).toContain("is-highlighted");
    expect(options[0]?.getAttribute("aria-selected")).toBe("true");
    expect(options[1]?.className).not.toContain("is-highlighted");
  });

  it("ArrowDown moves highlight down; ArrowUp moves it up; clamps at bounds", () => {
    render(
      <SlashSkillMenu query="" skills={SKILLS} onSelect={onSelect} onClose={onClose} />,
    );
    let options = screen.getAllByRole("option");
    expect(options[0]?.className).toContain("is-highlighted");

    fireEvent.keyDown(window, { key: "ArrowDown" });
    options = screen.getAllByRole("option");
    expect(options[1]?.className).toContain("is-highlighted");
    expect(options[0]?.className).not.toContain("is-highlighted");

    fireEvent.keyDown(window, { key: "ArrowDown" });
    options = screen.getAllByRole("option");
    expect(options[2]?.className).toContain("is-highlighted");

    // Clamp upper bound
    fireEvent.keyDown(window, { key: "ArrowDown" });
    options = screen.getAllByRole("option");
    expect(options[2]?.className).toContain("is-highlighted");

    fireEvent.keyDown(window, { key: "ArrowUp" });
    fireEvent.keyDown(window, { key: "ArrowUp" });
    options = screen.getAllByRole("option");
    expect(options[0]?.className).toContain("is-highlighted");

    // Clamp lower bound
    fireEvent.keyDown(window, { key: "ArrowUp" });
    options = screen.getAllByRole("option");
    expect(options[0]?.className).toContain("is-highlighted");
  });

  it("Enter selects the highlighted skill then closes", () => {
    render(
      <SlashSkillMenu query="" skills={SKILLS} onSelect={onSelect} onClose={onClose} />,
    );
    fireEvent.keyDown(window, { key: "ArrowDown" });
    fireEvent.keyDown(window, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0]?.[0]?.name).toBe("format");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Tab behaves like Enter", () => {
    render(
      <SlashSkillMenu query="" skills={SKILLS} onSelect={onSelect} onClose={onClose} />,
    );
    fireEvent.keyDown(window, { key: "Tab" });
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0]?.[0]?.name).toBe("audit");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Escape closes without selecting", () => {
    render(
      <SlashSkillMenu query="" skills={SKILLS} onSelect={onSelect} onClose={onClose} />,
    );
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("clicking an option selects + closes", () => {
    render(
      <SlashSkillMenu query="" skills={SKILLS} onSelect={onSelect} onClose={onClose} />,
    );
    fireEvent.click(screen.getByRole("option", { name: /refactor/ }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0]?.[0]?.name).toBe("refactor");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("query filter narrows the list", () => {
    render(
      <SlashSkillMenu query="form" skills={SKILLS} onSelect={onSelect} onClose={onClose} />,
    );
    const options = screen.getAllByRole("option");
    expect(options.length).toBe(1);
    expect(options[0]?.textContent).toContain("/format");
  });
});
