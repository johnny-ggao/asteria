import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

const TABBABLE_SELECTOR =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Module-scoped mount stack so coexisting Modal instances do not all respond
 * to the same Escape keydown. Each open Modal pushes its `onCloseRef.current`
 * on mount and pops on unmount; only the top-of-stack handler fires on Esc.
 *
 * Stored as an array of ref objects so we compare by identity, not by the
 * latest `onClose` closure (which `onCloseRef` mutates on every render).
 */
type CloseRef = { current: () => void };
const modalStack: CloseRef[] = [];

export interface ModalProps {
  open: boolean;
  size: "default" | "large";
  triggerRef: RefObject<HTMLElement>;
  onClose: () => void;
  /** Where to move focus when the dialog opens. Default focuses first tabbable child. */
  focusMode?: "first" | "container";
  children: ReactNode;
}

export function Modal({
  open,
  size,
  triggerRef,
  onClose,
  focusMode = "first",
  children,
}: ModalProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) {
      return;
    }

    const prevActive = document.activeElement as HTMLElement;
    modalStack.push(onCloseRef);

    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") {
        return;
      }
      // Only the most recently mounted open Modal handles Escape.
      if (modalStack[modalStack.length - 1] === onCloseRef) {
        onCloseRef.current();
      }
    }

    window.addEventListener("keydown", onKey);

    if (focusMode === "container") {
      boxRef.current?.focus({ preventScroll: true });
    } else {
      const first = boxRef.current?.querySelector<HTMLElement>(TABBABLE_SELECTOR);
      first?.focus({ preventScroll: true });
    }

    return () => {
      window.removeEventListener("keydown", onKey);
      const idx = modalStack.lastIndexOf(onCloseRef);
      if (idx !== -1) {
        modalStack.splice(idx, 1);
      }
      (triggerRef.current ?? prevActive)?.focus();
    };
  }, [open, focusMode, triggerRef]);

  if (typeof document === "undefined") {
    return null;
  }

  const contentTarget = document.querySelector(".content");
  const appWindowTarget = document.querySelector(".app-window");
  const target = size === "large" ? (appWindowTarget ?? contentTarget) : contentTarget;
  if (!open || !target) {
    return null;
  }

  const scrimClassName = size === "default" ? "amod-scrim" : "ed2-scrim";
  const boxClassName = size === "default" ? "amod" : "ed2 ed2-modal";

  return createPortal(
    <>
      <div
        className={scrimClassName}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
      />
      <div
        className={boxClassName}
        role="dialog"
        aria-modal="true"
        ref={boxRef}
        tabIndex={focusMode === "container" ? -1 : undefined}
      >
        {children}
      </div>
    </>,
    target,
  );
}
