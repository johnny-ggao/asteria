import { describe, it, expect, beforeEach, mock } from "bun:test";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { Modal } from "../Modal";

/**
 * D-08 stress harness for the Phase 5 Modal host.
 *
 * Covers the five ST-* scenarios from `.planning/phases/06-page-alignment-pass-a/06-RESEARCH.md §5.2`:
 *   ST-1 — single Modal + Esc closes once + focus returns to trigger
 *   ST-2 — single Modal + scrim click closes once + inner click does not bubble close
 *   ST-3 — single Modal + close-button click closes once + focus returns to trigger
 *   ST-4 — two coexisting Modals + Esc closes only the most recently mounted one
 *   ST-5 — sequential Modal open/close leaves exactly 1 [role="dialog"]
 */

function ModalHarness({
  open,
  onClose,
  size = "default",
  triggerLabel = "open",
  innerLabel = "first-action",
}: {
  open: boolean;
  onClose: () => void;
  size?: "default" | "large";
  triggerLabel?: string;
  innerLabel?: string;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={triggerRef} type="button">
        {triggerLabel}
      </button>
      <Modal open={open} size={size} triggerRef={triggerRef} onClose={onClose}>
        <button type="button" onClick={onClose}>
          {innerLabel}
        </button>
      </Modal>
    </>
  );
}

function NestedHarness({
  innerOpen,
  outerOpen,
  outerOnClose,
  innerOnClose,
}: {
  outerOpen: boolean;
  innerOpen: boolean;
  outerOnClose: () => void;
  innerOnClose: () => void;
}) {
  const outerTrigger = useRef<HTMLButtonElement>(null);
  const innerTrigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={outerTrigger} type="button">
        outer-trigger
      </button>
      <button ref={innerTrigger} type="button">
        inner-trigger
      </button>
      <Modal open={outerOpen} size="default" triggerRef={outerTrigger} onClose={outerOnClose}>
        <button type="button">outer-action</button>
      </Modal>
      <Modal open={innerOpen} size="large" triggerRef={innerTrigger} onClose={innerOnClose}>
        <button type="button">inner-action</button>
      </Modal>
    </>
  );
}

describe("Modal stress — D-08 ST-1..ST-5", () => {
  beforeEach(() => {
    document.body.innerHTML = '<div class="content"></div>';
  });

  it("ST-1: single large Modal + Escape calls onClose once and restores focus to trigger", () => {
    const onClose = mock(() => {});
    const focusSpy = mock(() => {});

    const { rerender } = render(
      <ModalHarness open={true} onClose={onClose} size="large" />,
    );

    const trigger = screen.getByRole("button", { name: "open" });
    trigger.focus = focusSpy;

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });

    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(<ModalHarness open={false} onClose={onClose} size="large" />);

    expect(focusSpy).toHaveBeenCalledTimes(1);
  });

  it("ST-2: scrim click on currentTarget closes, inner content click does not", () => {
    const onClose = mock(() => {});
    render(<ModalHarness open={true} onClose={onClose} size="large" />);

    const scrim = document.querySelector(".ed2-scrim");
    expect(scrim).not.toBeNull();
    fireEvent.click(scrim as Element);
    expect(onClose).toHaveBeenCalledTimes(1);

    const dialog = screen.getByRole("dialog");
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("ST-3: inner close-button click invokes onClose and restores focus to trigger on close", () => {
    const onClose = mock(() => {});
    const focusSpy = mock(() => {});

    const { rerender } = render(<ModalHarness open={true} onClose={onClose} />);

    const trigger = screen.getByRole("button", { name: "open" });
    trigger.focus = focusSpy;

    fireEvent.click(screen.getByRole("button", { name: "first-action" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(<ModalHarness open={false} onClose={onClose} />);
    expect(focusSpy).toHaveBeenCalledTimes(1);
  });

  it("ST-4: nested Modals — Escape closes only the most recently mounted Modal", () => {
    const outerOnClose = mock(() => {});
    const innerOnClose = mock(() => {});

    render(
      <NestedHarness
        outerOpen={true}
        innerOpen={true}
        outerOnClose={outerOnClose}
        innerOnClose={innerOnClose}
      />,
    );

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });

    expect(innerOnClose).toHaveBeenCalledTimes(1);
    expect(outerOnClose).toHaveBeenCalledTimes(0);
  });

  it("ST-5: sequential open/close — only one [role=dialog] and one scrim type at a time", () => {
    const onClose = mock(() => {});

    const { rerender } = render(
      <ModalHarness open={true} onClose={onClose} size="default" />,
    );

    expect(document.querySelectorAll('[role="dialog"]').length).toBe(1);
    expect(document.querySelectorAll(".amod-scrim").length).toBe(1);
    expect(document.querySelectorAll(".ed2-scrim").length).toBe(0);

    rerender(<ModalHarness open={false} onClose={onClose} size="default" />);
    expect(document.querySelectorAll('[role="dialog"]').length).toBe(0);
    expect(document.querySelectorAll(".amod-scrim").length).toBe(0);

    rerender(<ModalHarness open={true} onClose={onClose} size="large" />);
    expect(document.querySelectorAll('[role="dialog"]').length).toBe(1);
    expect(document.querySelectorAll(".ed2-scrim").length).toBe(1);
    expect(document.querySelectorAll(".amod-scrim").length).toBe(0);
  });
});
