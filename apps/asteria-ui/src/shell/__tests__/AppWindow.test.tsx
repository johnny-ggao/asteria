import { render, screen } from "@testing-library/react";
import { AppWindow } from "../AppWindow";

test("renders fluid app-window container with locked data attributes and no fake traffic lights", () => {
  render(<AppWindow><div>body</div></AppWindow>);
  const win = screen.getByTestId("app-window");
  expect(win).toBeTruthy();
  expect(win.classList.contains("app-window")).toBe(true);
  expect(win.getAttribute("data-density")).toBe("regular");
  expect(win.getAttribute("data-card")).toBe("bordered");
  expect(win.getAttribute("data-mono-tags")).toBe("on");
  // Fake macOS traffic lights are removed under native window decorations (Path B)
  expect(screen.queryByLabelText("close")).toBeNull();
  expect(screen.queryByLabelText("minimize")).toBeNull();
  expect(screen.queryByLabelText("zoom")).toBeNull();
  expect(document.querySelector(".mac-traffic")).toBeNull();
});
