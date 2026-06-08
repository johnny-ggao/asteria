import { z } from "zod";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

/**
 * useAppSettings — Phase 2 global persisted UI preferences store.
 *
 * Single source of truth for theme / sidebar glass / chat background /
 * composer shrink / language / sidebar mode + two locked-internal dimensions
 * (`_density`, `_card`). Persisted to localStorage under
 * `vulture-app-settings` (version=1) via zustand `persist` middleware.
 *
 * Rehydration is fault-tolerant: zod `safeParse` on the persisted blob, and on
 * failure we fall back to `DEFAULT_SETTINGS` and log one error line (allowed
 * at this error-boundary entry point per CLAUDE.md).
 *
 * DOM side-effect contract (5 attributes on `<html>`):
 *   data-theme            — "light" | "dark" (system → resolved via matchMedia)
 *   data-sidebar-glass    — "on" | "off"
 *   data-chat-bg          — "plain" | "dots" | "grid"
 *   data-composer-shrink  — "on" | "off"
 *   lang                  — BCP-47 ("zh" → "zh-CN", "en", "ja")
 *
 * `.app-window` attributes (`data-sidebar`, `data-density`, `data-card`) are
 * the responsibility of `AppWindow.tsx` (02-04) — this store does not touch
 * them.
 */

export const ThemeSchema = z.enum(["light", "dark", "system"]);
export type Theme = z.infer<typeof ThemeSchema>;

export const ChatBgSchema = z.enum(["plain", "dots", "grid"]);
export type ChatBg = z.infer<typeof ChatBgSchema>;

export const LanguageSchema = z.enum(["zh", "en", "ja"]);
export type Language = z.infer<typeof LanguageSchema>;

export const SidebarModeSchema = z.enum(["expanded", "rail"]);
export type SidebarMode = z.infer<typeof SidebarModeSchema>;

export const DensitySchema = z.enum(["compact", "regular", "comfy"]);
export type Density = z.infer<typeof DensitySchema>;

export const CardSchema = z.enum(["bordered", "quiet", "recessed"]);
export type Card = z.infer<typeof CardSchema>;

export const AppSettingsSchema = z
  .object({
    theme: ThemeSchema,
    sidebarGlass: z.boolean(),
    chatBg: ChatBgSchema,
    composerShrink: z.boolean(),
    language: LanguageSchema,
    sidebarMode: SidebarModeSchema,
    _density: DensitySchema,
    _card: CardSchema,
  })
  .strict();
export type AppSettings = z.infer<typeof AppSettingsSchema>;

/**
 * Locked default settings — D-07a fallback target. Any rehydrate failure or
 * cold-start path lands here.
 */
const DEFAULT_SETTINGS: AppSettings = {
  theme: "light",
  sidebarGlass: true,
  chatBg: "plain",
  composerShrink: false,
  language: "zh",
  sidebarMode: "expanded",
  _density: "regular",
  _card: "bordered",
};

interface AppSettingsState extends AppSettings {
  setTheme: (v: Theme) => void;
  setSidebarGlass: (v: boolean) => void;
  setChatBg: (v: ChatBg) => void;
  setComposerShrink: (v: boolean) => void;
  setLanguage: (v: Language) => void;
  setSidebarMode: (v: SidebarMode) => void;
}

/**
 * Map `language` to a BCP-47 `lang` attribute. Only `zh` needs expansion;
 * `en` and `ja` are already valid BCP-47 primary tags.
 */
function languageToBcp47(language: Language): string {
  return language === "zh" ? "zh-CN" : language;
}

/**
 * Resolve `theme: "system"` against the current `prefers-color-scheme` media
 * query. Returns "light" or "dark"; defensive against environments where
 * `matchMedia` is unavailable.
 */
function resolveTheme(theme: Theme): "light" | "dark" {
  if (theme !== "system") {return theme;}
  try {
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
  } catch {
    // matchMedia unavailable — fall through to light default
  }
  return "light";
}

/**
 * Read ?theme=light|dark fidelity capture override (Phase 1 D-09 / Phase 5 captures).
 * When set, DOM theme must not be overwritten by persisted app settings.
 */
function readFidelityThemeOverride(): "light" | "dark" | null {
  if (typeof window === "undefined") {return null;}
  try {
    const theme = new URLSearchParams(window.location.search).get("theme");
    if (theme === "dark" || theme === "light") {return theme;}
  } catch {
    // URLSearchParams unavailable
  }
  return null;
}

const SYSTEM_THEME_QUERY = "(prefers-color-scheme: dark)";
let systemThemeMedia: MediaQueryList | null = null;
let systemThemeListener: ((event: MediaQueryListEvent) => void) | null = null;

function ensureSystemThemeListener(): void {
  if (typeof window === "undefined" || !window.matchMedia) {return;}
  try {
    const nextMedia = window.matchMedia(SYSTEM_THEME_QUERY);
    if (systemThemeMedia === nextMedia && systemThemeListener !== null) {return;}

    if (systemThemeMedia && systemThemeListener) {
      if (typeof systemThemeMedia.removeEventListener === "function") {
        systemThemeMedia.removeEventListener("change", systemThemeListener);
      } else {
        systemThemeMedia.removeListener(systemThemeListener);
      }
    }

    systemThemeListener = () => {
      const state = useAppSettings.getState();
      if (state.theme === "system") {
        applyAppSettingsToDom(state);
      }
    };
    systemThemeMedia = nextMedia;

    if (typeof nextMedia.addEventListener === "function") {
      nextMedia.addEventListener("change", systemThemeListener);
    } else {
      nextMedia.addListener(systemThemeListener);
    }
  } catch {
    // matchMedia listeners are best-effort; direct settings writes still sync DOM.
  }
}

/**
 * SSR-safe (no-op when `document` is undefined). Intentionally does NOT write
 * `.app-window` attributes — those are owned by `AppWindow.tsx` (02-04).
 */
export function applyAppSettingsToDom(settings: AppSettings): void {
  if (typeof document === "undefined") {return;}
  try {
    if (settings.theme === "system") {ensureSystemThemeListener();}
    const root = document.documentElement;
    const fidelityTheme = readFidelityThemeOverride();
    root.setAttribute("data-theme", fidelityTheme ?? resolveTheme(settings.theme));
    root.setAttribute("data-sidebar-glass", settings.sidebarGlass ? "on" : "off");
    root.setAttribute("data-chat-bg", settings.chatBg);
    root.setAttribute("data-composer-shrink", settings.composerShrink ? "on" : "off");
    root.setAttribute("lang", languageToBcp47(settings.language));
  } catch {
    // defensive — setAttribute should not throw in a real DOM, but never let
    // a UI preference write crash the app
  }
}

export const useAppSettings = create<AppSettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      setTheme: (theme) => set((s) => ({ ...s, theme })),
      setSidebarGlass: (sidebarGlass) => set((s) => ({ ...s, sidebarGlass })),
      setChatBg: (chatBg) => set((s) => ({ ...s, chatBg })),
      setComposerShrink: (composerShrink) => set((s) => ({ ...s, composerShrink })),
      setLanguage: (language) => set((s) => ({ ...s, language })),
      setSidebarMode: (sidebarMode) => set((s) => ({ ...s, sidebarMode })),
    }),
    {
      name: "vulture-app-settings",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        theme: s.theme,
        sidebarGlass: s.sidebarGlass,
        chatBg: s.chatBg,
        composerShrink: s.composerShrink,
        language: s.language,
        sidebarMode: s.sidebarMode,
        _density: s._density,
        _card: s._card,
      }),
      merge: (persistedState, currentState) => {
        const parsed = AppSettingsSchema.safeParse(persistedState);
        if (!parsed.success) {
          // Allowed error-boundary log (CLAUDE.md): rehydrate validation
          // failure → silent fallback to defaults already provided by
          // `currentState`.
          console.error(
            "[useAppSettings] persisted state failed schema validation, falling back to defaults",
            parsed.error.flatten(),
          );
          return currentState;
        }
        return { ...currentState, ...parsed.data };
      },
      onRehydrateStorage: () => (state) => {
        if (state) {applyAppSettingsToDom(state);}
      },
    },
  ),
);

// Any setter (or external setState) triggers a DOM sync immediately, so
// consumers do not need a React effect to keep `<html>` attributes in sync
// with the store.
useAppSettings.subscribe((state) => {
  applyAppSettingsToDom(state);
});

// Module-load apply: covers the window between the inline `<head>` script
// (02-04) writing `<html>` and React mounting. Safe to run multiple times.
applyAppSettingsToDom(useAppSettings.getState());
