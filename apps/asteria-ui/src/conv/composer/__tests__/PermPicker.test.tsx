/**
 * PermPicker.test.tsx — Phase 05 Plan 06 (COMP-03).
 *
 * Verifies permission mode toggle UI, optimistic update, API wire shape,
 * and rollback on failure. Uses real ConversationPermissionMode type
 * (feedback_fixture_shape_masks_bug).
 */

import { afterAll, beforeEach, describe, expect, it, mock, spyOn } from "bun:test";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import type { ConversationPermissionMode } from "@vulture/protocol/src/v1/conversation";

import { PermPicker } from "../PermPicker";
import { conversationsApi } from "../../../api/conversations";
import * as RuntimeProvider from "../../../runtime/RuntimeProvider";
import type { ApiClient } from "../../../runtime/apiClient";

const mockedApiClient = { patch: mock(() => Promise.resolve({})) } as unknown as ApiClient;
const mockedUpdate = mock((..._args: unknown[]) => Promise.resolve({} as never));

const useApiClientSpy = spyOn(RuntimeProvider, "useApiClient").mockImplementation(
  () => mockedApiClient,
);
const updateSpy = spyOn(conversationsApi, "update").mockImplementation(
  mockedUpdate as unknown as typeof conversationsApi.update,
);

afterAll(() => {
  useApiClientSpy.mockRestore();
  updateSpy.mockRestore();
});

beforeEach(() => {
  mockedUpdate.mockReset();
  mockedUpdate.mockImplementation(() => Promise.resolve({} as never));
});

describe("PermPicker", () => {
  it("Test 1: currentMode=default — trigger label 默认, no is-on", () => {
    render(
      <PermPicker conversationId="conv-1" currentMode="default" onChange={() => {}} />,
    );
    const btn = screen.getByRole("button", { name: /默认/ });
    expect(btn.textContent).toContain("默认");
    expect(btn.className).not.toContain("is-on");
  });

  it("Test 2: currentMode=full_access — trigger label 完全访问权限, is-on", () => {
    render(
      <PermPicker conversationId="conv-1" currentMode="full_access" onChange={() => {}} />,
    );
    const btn = screen.getByRole("button", { name: /完全访问权限/ });
    expect(btn.textContent).toContain("完全访问权限");
    expect(btn.className).toContain("is-on");
  });

  it("Test 3: click trigger — popover with section + 2 menuitemradio + aria-checked", () => {
    render(
      <PermPicker conversationId="conv-1" currentMode="default" onChange={() => {}} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /默认/ }));
    expect(screen.getByText("工具调用权限")).toBeTruthy();
    const defaultItem = screen.getByRole("menuitemradio", { name: /默认/ });
    const fullItem = screen.getByRole("menuitemradio", { name: /完全访问权限/ });
    expect(defaultItem.getAttribute("aria-checked")).toBe("true");
    expect(fullItem.getAttribute("aria-checked")).toBe("false");
  });

  it("Test 4: select 完全访问权限 — optimistic onChange + update wire", async () => {
    const modes: ConversationPermissionMode[] = [];
    render(
      <PermPicker
        conversationId="conv-1"
        currentMode="default"
        onChange={(next) => modes.push(next)}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /默认/ }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: /完全访问权限/ }));
    await waitFor(() => {
      expect(mockedUpdate.mock.calls.length).toBe(1);
    });
    expect(modes).toEqual(["full_access"]);
    expect(mockedUpdate.mock.calls[0]?.[2]).toEqual({ permissionMode: "full_access" });
  });

  it("Test 5: update reject — rollback onChange + inline error chip", async () => {
    mockedUpdate.mockRejectedValueOnce(new Error("network down"));
    const modes: ConversationPermissionMode[] = [];
    render(
      <PermPicker
        conversationId="conv-1"
        currentMode="default"
        onChange={(next) => modes.push(next)}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /默认/ }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: /完全访问权限/ }));
    await waitFor(() => {
      expect(modes).toEqual(["full_access", "default"]);
    });
    expect(screen.getByRole("alert").textContent).toContain("权限切换失败");
  });

  it("Test 6: conversationId=null — select does not call update", async () => {
    render(
      <PermPicker conversationId={null} currentMode="default" onChange={() => {}} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /默认/ }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: /完全访问权限/ }));
    await waitFor(() => {
      expect(mockedUpdate.mock.calls.length).toBe(0);
    });
  });

  it("Test 7: trigger renders ShieldCheckIcon when currentMode=full_access", () => {
    const { container } = render(
      <PermPicker conversationId="conv-1" currentMode="full_access" onChange={() => {}} />,
    );
    const trigger = screen.getByRole("button", { name: /完全访问权限/ });
    const shieldCheck = trigger.querySelector("[data-testid='shield-check-icon']");
    const shieldPlain = trigger.querySelector("[data-testid='shield-icon']");
    expect(shieldCheck).not.toBeNull();
    expect(shieldPlain).toBeNull();
    // sanity: also exists somewhere in document (the trigger itself)
    expect(container.querySelectorAll("[data-testid='shield-check-icon']").length).toBeGreaterThanOrEqual(1);
  });

  it("Test 8: trigger renders ShieldIcon when currentMode=default", () => {
    render(
      <PermPicker conversationId="conv-1" currentMode="default" onChange={() => {}} />,
    );
    const trigger = screen.getByRole("button", { name: /默认/ });
    const shieldPlain = trigger.querySelector("[data-testid='shield-icon']");
    const shieldCheck = trigger.querySelector("[data-testid='shield-check-icon']");
    expect(shieldPlain).not.toBeNull();
    expect(shieldCheck).toBeNull();
  });

  it("Test 9: trigger className toggles is-on only in full_access", () => {
    const { rerender } = render(
      <PermPicker conversationId="conv-1" currentMode="default" onChange={() => {}} />,
    );
    expect(screen.getByRole("button", { name: /默认/ }).className).not.toContain("is-on");
    rerender(
      <PermPicker conversationId="conv-1" currentMode="full_access" onChange={() => {}} />,
    );
    expect(screen.getByRole("button", { name: /完全访问权限/ }).className).toContain("is-on");
  });
});
