import { render, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, test, expect } from "bun:test";
import { PageConv } from "../PageConv";

// ---------------------------------------------------------------------------
// Helper: render PageConv with a given ?fidelity= query param.
// Structure tests use ?fidelity=default so they exercise the deterministic
// DEMO_TURNS path (no gateway required). The real read path is covered by
// PageConv.readPath.test.tsx (Task 1b).
//
// ISOLATION: window.location is replaced via Object.defineProperty per test.
// We save/restore the original location object in beforeEach/afterEach so
// that subsequent test files (e.g. AgentDetailRouting) read a valid Location
// whose hash property behaves correctly (not a stale plain-object snapshot).
// ---------------------------------------------------------------------------

let _savedLocation: typeof window.location | null = null;

beforeEach(() => {
  _savedLocation = window.location;
});

afterEach(() => {
  if (_savedLocation !== null) {
    Object.defineProperty(window, "location", {
      value: _savedLocation,
      writable: true,
      configurable: true,
    });
    _savedLocation = null;
  }
});

function renderWithFidelity(param: string) {
  Object.defineProperty(window, "location", {
    value: { ...(_savedLocation ?? window.location), search: `?fidelity=${param}` },
    writable: true,
    configurable: true,
  });
  return render(<PageConv onNav={() => {}} />);
}

// Structure tests use fidelity=default (deterministic DEMO_TURNS, no gateway).
test("conv renders left-aligned msg column with user+assistant rows", () => {
  const { container } = renderWithFidelity("default");
  const col = container.querySelector(".msg-col");
  expect(col).toBeTruthy();
  const userRow = container.querySelector(".msg-row.is-user");
  expect(userRow).toBeTruthy();
  // left-align contract: user row is NOT right-justified
  expect(getComputedStyle(userRow!).alignItems).not.toBe("flex-end");
});

test("conv renders assistant rows", () => {
  const { container } = renderWithFidelity("default");
  const assistRow = container.querySelector(".msg-row.is-assist");
  expect(assistRow).toBeTruthy();
});

test("conv renders topbar with title", () => {
  const { container } = renderWithFidelity("default");
  const topbar = container.querySelector(".conv-topbar");
  expect(topbar).toBeTruthy();
});

test("conv renders msg-head with avatar and name", () => {
  const { container } = renderWithFidelity("default");
  const heads = container.querySelectorAll(".msg-head");
  expect(heads.length).toBeGreaterThan(0);
  // each head has avatar + name
  heads.forEach((head) => {
    expect(head.querySelector(".msg-avatar")).toBeTruthy();
    expect(head.querySelector(".msg-name")).toBeTruthy();
  });
});

test("user msg-head shows [L] You label on left", () => {
  const { container } = renderWithFidelity("default");
  const userRow = container.querySelector(".msg-row.is-user");
  expect(userRow).toBeTruthy();
  const head = userRow!.querySelector(".msg-head");
  expect(head).toBeTruthy();
  expect(head!.textContent).toContain("You");
});

test("assistant msg-head shows 研发协作员 label", () => {
  const { container } = renderWithFidelity("default");
  const assistRow = container.querySelector(".msg-row.is-assist");
  expect(assistRow).toBeTruthy();
  const head = assistRow!.querySelector(".msg-head");
  expect(head).toBeTruthy();
  expect(head!.textContent).toContain("研发协作员");
});

// ---------------------------------------------------------------------------
// Empty-state composer centering
// The hero and composer should sit as a centered group instead of pushing the
// composer to the viewport bottom.
// ---------------------------------------------------------------------------
test("empty state conv-stream does not force bottom anchoring", () => {
  const { container } = renderWithFidelity("empty");
  const stream = container.querySelector(".conv-stream");
  expect(stream).toBeTruthy();
  const el = stream as HTMLElement;
  expect(el.style.flex).toBe("0 0 auto");
});

test("empty state renders EmptyState and Composer both present", () => {
  const { container } = renderWithFidelity("empty");
  // EmptyState renders the hero / suggestion chips
  expect(container.querySelector(".state-slice.is-empty")).toBeTruthy();
  // Composer renders the composer-wrap
  expect(container.querySelector(".composer-wrap")).toBeTruthy();
});

test("empty state moves agent picker into centered hero", () => {
  const { container } = renderWithFidelity("empty");
  const topbar = container.querySelector(".conv-topbar");
  expect(topbar).toBeTruthy();
  expect(topbar!.querySelector(".conv-agent-picker")).toBeNull();
  expect(container.querySelector(".state-slice.is-empty .conv-agent-picker-hero")).toBeTruthy();
  expect(container.querySelector(".conv-page.is-empty-conv")).toBeTruthy();
});

// ---------------------------------------------------------------------------
// D-10: the read-only /context 诊断面板 is mounted as a SINGLE collapsible
// inspector reachable from the conv topbar action bar — no new top-level route.
// Closed by default; the topbar toggle mounts the inspector surface keyed to
// the active conversation. (Fidelity path: the hook inside is inert because
// apiClient/conversationId are passed null, so this stays gateway-free.)
// ---------------------------------------------------------------------------
test("conv topbar exposes the /context inspector toggle", () => {
  const { container } = renderWithFidelity("default");
  const toggle = container.querySelector(".conv-context-toggle");
  expect(toggle).toBeTruthy();
});

test("/context inspector is closed by default and mounts on toggle", () => {
  const { container } = renderWithFidelity("default");
  // Closed by default — no inspector surface present.
  expect(container.querySelector(".conv-context-inspector")).toBeNull();

  const toggle = container.querySelector(".conv-context-toggle") as HTMLElement;
  expect(toggle).toBeTruthy();
  fireEvent.click(toggle);

  // Toggled open — the single inspector surface is mounted with the panel inside.
  const inspector = container.querySelector(".conv-context-inspector");
  expect(inspector).toBeTruthy();
  expect(inspector!.querySelector(".context-panel")).toBeTruthy();

  // Re-clicking closes it (single, reversible mount).
  fireEvent.click(toggle);
  expect(container.querySelector(".conv-context-inspector")).toBeNull();
});
