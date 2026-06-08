import { type ReactNode, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";

interface PortalHostProps {
  children: ReactNode;
}

/**
 * PortalHost — renders children via createPortal into the .app-window element.
 *
 * Per chat6/chat8 design rules: modals and drawers must portal to .app-window
 * (NOT the viewport), so they are bounded by the fluid .app-window (which fills
 * the native OS window).
 *
 * Uses useLayoutEffect (synchronous, runs before paint) so the portal target
 * is resolved before the first visible frame — avoids a one-frame flash where
 * children render in place before being moved. Also makes the portal testable
 * with @testing-library/react's act() wrapper.
 *
 * Returns null when .app-window is not yet in the DOM (e.g. SSR or test
 * environments without the shell container). Callers should ensure the shell
 * is mounted before rendering modals/drawers.
 */
export function PortalHost({ children }: PortalHostProps) {
  const [container, setContainer] = useState<Element | null>(null);

  useLayoutEffect(() => {
    const el = document.querySelector(".app-window");
    setContainer(el);
  }, []);

  if (!container) {return null;}
  return createPortal(children, container);
}
