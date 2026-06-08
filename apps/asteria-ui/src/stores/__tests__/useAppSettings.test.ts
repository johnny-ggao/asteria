import { afterEach, describe, expect, mock, test } from "bun:test";
import type { AppSettings } from "../useAppSettings";

const defaults: AppSettings = {
  theme: "light",
  sidebarGlass: true,
  chatBg: "plain",
  composerShrink: false,
  language: "zh",
  sidebarMode: "expanded",
  _density: "regular",
  _card: "bordered",
};

localStorage.setItem(
  "vulture-app-settings",
  JSON.stringify({ state: defaults, version: 1 }),
);
const { applyAppSettingsToDom, useAppSettings } = await import("../useAppSettings");

function setMatchMedia(matches: boolean) {
  let currentMatches = matches;
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const mql = {
    get matches() {
      return currentMatches;
    },
    media: "(prefers-color-scheme: dark)",
    onchange: null,
    addEventListener: mock((_type: string, listener: (event: MediaQueryListEvent) => void) => {
      listeners.add(listener);
    }),
    removeEventListener: mock((_type: string, listener: (event: MediaQueryListEvent) => void) => {
      listeners.delete(listener);
    }),
    addListener: mock((listener: (event: MediaQueryListEvent) => void) => {
      listeners.add(listener);
    }),
    removeListener: mock((listener: (event: MediaQueryListEvent) => void) => {
      listeners.delete(listener);
    }),
    dispatchEvent: mock(() => true),
  } as unknown as MediaQueryList;

  window.matchMedia = mock(() => mql);

  return {
    trigger(nextMatches: boolean) {
      currentMatches = nextMatches;
      const event = { matches: nextMatches, media: mql.media } as MediaQueryListEvent;
      listeners.forEach((listener) => listener(event));
    },
  };
}

afterEach(() => {
  useAppSettings.setState(defaults);
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-sidebar-glass");
  document.documentElement.removeAttribute("data-chat-bg");
  document.documentElement.removeAttribute("data-composer-shrink");
  document.documentElement.removeAttribute("lang");
});

describe("useAppSettings", () => {
  test("system theme follows live prefers-color-scheme changes", () => {
    const media = setMatchMedia(false);
    useAppSettings.getState().setTheme("system");
    applyAppSettingsToDom(useAppSettings.getState());

    expect(document.documentElement.getAttribute("data-theme")).toBe("light");

    media.trigger(true);
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");

    media.trigger(false);
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  });
});
