import { describe, it, expect, beforeEach, mock } from "bun:test";
import { render, screen, fireEvent } from "@testing-library/react";
import { useRef } from "react";
import { Modal } from "../Modal";

function ModalHarness({
  open,
  onClose,
  size = "default",
}: {
  open: boolean;
  onClose: () => void;
  size?: "default" | "large";
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={triggerRef} type="button">
        open
      </button>
      <Modal open={open} size={size} triggerRef={triggerRef} onClose={onClose}>
        <button type="button">first-action</button>
      </Modal>
    </>
  );
}

describe("Modal — portal host smoke", () => {
  beforeEach(() => {
    document.body.innerHTML = '<div class="content"></div>';
  });

  it("renders dialog inside .content portal when open", () => {
    render(<ModalHarness open={true} onClose={() => {}} />);

    const content = document.querySelector(".content");
    const dialog = screen.getByRole("dialog");

    expect(content?.contains(dialog)).toBe(true);
    expect(dialog.getAttribute("aria-modal")).toBe("true");
  });

  it("renders large dialogs against the app window when the shell is present", () => {
    document.body.innerHTML = `
      <div class="app-window">
        <div class="shell-body">
          <main class="content"></main>
        </div>
      </div>
    `;

    render(<ModalHarness open={true} onClose={() => {}} size="large" />);

    const appWindow = document.querySelector(".app-window");
    const content = document.querySelector(".content");
    const dialog = screen.getByRole("dialog");

    expect(appWindow?.contains(dialog)).toBe(true);
    expect(content?.contains(dialog)).toBe(false);
    expect(dialog.classList.contains("ed2-modal")).toBe(true);
  });

  it("calls onClose once when Escape is pressed", () => {
    const onClose = mock(() => {});
    render(<ModalHarness open={true} onClose={onClose} />);

    fireEvent.keyDown(window, { key: "Escape" });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("calls onClose once when scrim is clicked directly", () => {
    const onClose = mock(() => {});
    render(<ModalHarness open={true} onClose={onClose} />);

    const scrim = document.querySelector(".amod-scrim");
    expect(scrim).not.toBeNull();
    fireEvent.click(scrim as Element);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("does not call onClose when clicking inside the modal box", () => {
    const onClose = mock(() => {});
    render(<ModalHarness open={true} onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "first-action" }));

    expect(onClose).not.toHaveBeenCalled();
  });

  it("focuses the first tabbable element when open", () => {
    render(<ModalHarness open={true} onClose={() => {}} />);

    const firstAction = screen.getByRole("button", { name: "first-action" });
    expect(document.activeElement).toBe(firstAction);
  });

  it("returns focus to triggerRef when closed", () => {
    const onClose = mock(() => {});
    const focusSpy = mock(() => {});

    const { rerender } = render(<ModalHarness open={true} onClose={onClose} />);

    const trigger = screen.getByRole("button", { name: "open" });
    trigger.focus = focusSpy;

    rerender(<ModalHarness open={false} onClose={onClose} />);

    expect(focusSpy).toHaveBeenCalledTimes(1);
  });
});
