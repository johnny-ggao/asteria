/**
 * ModelPicker.test.tsx — Phase 05 Plan 03 (COMP-01 + COMP-05) +
 * Plan 10 anchored-popover regression coverage.
 *
 * Two-tier model popover: provider hover-switch + model select + capability tags.
 * After Plan 10 the menu is an anchored popover (sibling of trigger inside
 * `.cbtn-model-wrap`) — not a centered Modal.
 */

import { describe, it, expect, mock, beforeEach } from "bun:test";
import { render, screen, fireEvent } from "@testing-library/react";
import type { Connection } from "@vulture/protocol/src/v1/modelConfig";

const mockRefresh = mock(async () => {});

const FIXTURE_PROVIDERS: Connection[] = [
  {
    id: "openai",
    name: "OpenAI",
    kind: "openai-responses",
    enabled: true,
    models: [
      {
        id: "gpt-4o",
        modelRef: "openai/gpt-4o",
        name: "GPT-4o",
        reasoning: false,
        input: ["text"],
      },
      {
        id: "gpt-4o-mini",
        modelRef: "openai/gpt-4o-mini",
        name: "GPT-4o Mini",
        reasoning: false,
        input: ["text"],
      },
    ],
    authProfiles: [],
    authOrder: [],
  },
  {
    id: "anthropic",
    name: "Anthropic",
    kind: "anthropic",
    enabled: true,
    models: [
      {
        id: "claude-3-5-sonnet",
        modelRef: "anthropic/claude-3-5-sonnet",
        name: "Claude 3.5 Sonnet",
        reasoning: true,
        input: ["text"],
      },
      {
        id: "claude-haiku",
        modelRef: "anthropic/claude-haiku",
        name: "Claude Haiku",
        reasoning: false,
        input: ["text"],
      },
    ],
    authProfiles: [],
    authOrder: [],
  },
];

mock.module("../useModelCatalog", () => ({
  useModelCatalog: () => ({
    phase: "loaded" as const,
    providers: FIXTURE_PROVIDERS,
    defaultModel: null,
    refresh: mockRefresh,
  }),
}));

import { ModelPicker } from "../ModelPicker";

describe("ModelPicker", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    mockRefresh.mockReset();
    mockRefresh.mockImplementation(async () => {});
  });

  it("Test 1: renders current model label and provider mark; no popover when closed", () => {
    const { container } = render(
      <ModelPicker selectedModelId="gpt-4o" onSelectModel={() => {}} />,
    );
    const trigger = screen.getByRole("button", { name: /GPT-4o/i });
    expect(trigger.className).toContain("cbtn-model");
    expect(trigger.textContent).toContain("GPT-4o");
    expect(trigger.textContent).toContain("O");
    expect(container.querySelector(".cbtn-model-menu")).toBeNull();
  });

  it("Test 2: click trigger opens listbox with provider and models columns anchored to wrap", () => {
    const { container } = render(
      <ModelPicker selectedModelId="gpt-4o" onSelectModel={() => {}} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /GPT-4o/i }));
    expect(mockRefresh).toHaveBeenCalledTimes(0);
    expect(screen.getByRole("listbox", { name: "模型列表" })).toBeTruthy();
    expect(container.querySelector(".cbtn-model-wrap > .cbtn-model-menu")).toBeTruthy();
    expect(container.querySelector(".cmm-col-prov")).toBeTruthy();
    expect(container.querySelector(".cmm-col-models")).toBeTruthy();
  });

  it("Test 3: click second provider switches models column", () => {
    const { container } = render(
      <ModelPicker selectedModelId="gpt-4o" onSelectModel={() => {}} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /GPT-4o/i }));
    const anthropicRow = container.querySelector(".cmm-col-prov .cmm-prov:nth-child(2)");
    expect(anthropicRow).toBeTruthy();
    fireEvent.click(anthropicRow!);
    const modelsCol = container.querySelector(".cmm-col-models");
    expect(modelsCol?.textContent).toContain("Claude 3.5 Sonnet");
    expect(modelsCol?.textContent).toContain("Claude Haiku");
    expect(modelsCol?.textContent).not.toContain("GPT-4o Mini");
  });

  it("Test 4: click model row calls onSelectModel and closes popover", () => {
    const selected: string[] = [];
    const { container } = render(
      <ModelPicker
        selectedModelId="gpt-4o"
        onSelectModel={(id) => selected.push(id)}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /GPT-4o/i }));
    const anthropicRow = container.querySelector(".cmm-col-prov .cmm-prov:nth-child(2)");
    fireEvent.click(anthropicRow!);
    fireEvent.click(screen.getByRole("button", { name: /Claude 3.5 Sonnet/i }));
    expect(selected).toEqual(["claude-3-5-sonnet"]);
    expect(container.querySelector(".cbtn-model-menu")).toBeNull();
  });

  it("Test 5: selected model row has is-on and shows capability tag labels", () => {
    const { container } = render(
      <ModelPicker selectedModelId="gpt-4o" onSelectModel={() => {}} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /GPT-4o/i }));
    const onRow = container.querySelector(".cmm-model.is-on");
    expect(onRow).toBeTruthy();
    expect(onRow?.textContent).toContain("GPT-4o");
    expect(onRow?.textContent).toContain("轻量");
    expect(onRow?.textContent).toContain("工具");
    expect(onRow?.textContent).toContain("多模态");
  });

  it("resolves catalog entries by modelRef as well as id", () => {
    render(
      <ModelPicker
        selectedModelId="anthropic/claude-3-5-sonnet"
        onSelectModel={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: /Claude 3.5 Sonnet/i })).toBeTruthy();
  });

  it("Test 6: shows empty-state popover when no providers are available", () => {
    render(
      <ModelPicker
        selectedModelId={null}
        onSelectModel={() => {}}
        fidelityProviders={[]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /选择模型/i }));
    expect(mockRefresh).toHaveBeenCalledTimes(0);
    expect(screen.getByRole("status").textContent).toContain("暂无可用模型");
  });

  it("Test 7: clicking first provider keeps popover mounted", () => {
    const { container } = render(
      <ModelPicker selectedModelId="claude-3-5-sonnet" onSelectModel={() => {}} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Claude 3.5 Sonnet/i }));
    expect(screen.getByRole("listbox", { name: "模型列表" })).toBeTruthy();
    const modelsCol = () => container.querySelector(".cmm-col-models");
    expect(modelsCol()?.textContent).toContain("Claude 3.5 Sonnet");
    const openAiRow = container.querySelector(".cmm-col-prov .cmm-prov:first-child");
    fireEvent.click(openAiRow!);
    expect(screen.getByRole("listbox", { name: "模型列表" })).toBeTruthy();
    expect(modelsCol()?.textContent).toContain("GPT-4o");
    expect(modelsCol()?.textContent).not.toContain("Claude 3.5 Sonnet");
  });

  describe("anchored popover regression (Plan 10)", () => {
    it("does not render any Modal chrome (amod-model-picker / amod-scrim / role=dialog)", () => {
      const { container } = render(
        <ModelPicker
          selectedModelId="gpt-4o"
          onSelectModel={() => {}}
          fidelityProviders={FIXTURE_PROVIDERS}
          fidelityDefaultOpen={true}
        />,
      );
      expect(container.querySelectorAll(".amod-model-picker").length).toBe(0);
      expect(container.querySelectorAll(".amod-scrim").length).toBe(0);
      expect(container.querySelectorAll(".amod-model-picker-title").length).toBe(0);
      expect(document.body.querySelectorAll(".amod-model-picker").length).toBe(0);
      expect(document.body.querySelectorAll(".amod-scrim").length).toBe(0);
      expect(container.querySelector("[role=\"dialog\"]")).toBeNull();
    });

    it("renders the popover as a direct child of .cbtn-model-wrap (no portal target)", () => {
      const { container } = render(
        <ModelPicker
          selectedModelId="gpt-4o"
          onSelectModel={() => {}}
          fidelityProviders={FIXTURE_PROVIDERS}
          fidelityDefaultOpen={true}
        />,
      );
      const anchoredMenu = container.querySelector(".cbtn-model-wrap > .cbtn-model-menu");
      expect(anchoredMenu).toBeTruthy();
      expect(anchoredMenu?.parentElement?.className).toContain("cbtn-model-wrap");
      // Menu sits in the same container subtree as the trigger button — no portal.
      const trigger = container.querySelector(".cbtn-model-wrap > .cbtn.cbtn-model");
      expect(trigger).toBeTruthy();
      expect(trigger?.parentElement).toBe(anchoredMenu?.parentElement ?? null);
    });

    it("does not display a '选择模型' header chrome above the popover", () => {
      const { container } = render(
        <ModelPicker
          selectedModelId="gpt-4o"
          onSelectModel={() => {}}
          fidelityProviders={FIXTURE_PROVIDERS}
          fidelityDefaultOpen={true}
        />,
      );
      // The only legitimate "选择模型" string is the trigger fallback label
      // (used when no model is selected). With selectedModelId="gpt-4o" the
      // trigger shows "GPT-4o", so no element in the tree should contain
      // "选择模型" at all.
      const allText = container.textContent ?? "";
      expect(allText).not.toContain("选择模型");
      expect(container.querySelectorAll(".amod-model-picker-h").length).toBe(0);
    });
  });
});
