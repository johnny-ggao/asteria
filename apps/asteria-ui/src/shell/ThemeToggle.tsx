import { useAppSettings } from "../stores/useAppSettings";

/**
 * ThemeToggle — light↔dark toggle backed by `useAppSettings`. The store's
 * `applyAppSettingsToDom` subscription is the sole writer of `<html
 * data-theme>`; this component is purely a UI affordance.
 *
 * "system" remains a valid persisted theme value (set from `SetGeneral` three-
 * way segmented control). When the current value is "system", we resolve the
 * apparent light/dark for icon display but the click still flips to an
 * explicit "light" / "dark" so the user's intent is recorded.
 */
export function ThemeToggle() {
  const theme = useAppSettings((s) => s.theme);
  const setTheme = useAppSettings((s) => s.setTheme);

  const isLight =
    theme === "light" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      Boolean(window.matchMedia) &&
      !window.matchMedia("(prefers-color-scheme: dark)").matches);

  const toggle = () => {
    setTheme(isLight ? "dark" : "light");
  };

  return (
    <button
      className="sb-themer-btn"
      onClick={toggle}
      title={isLight ? "切换深色模式" : "切换浅色模式"}
      aria-label={isLight ? "切换深色模式" : "切换浅色模式"}
    >
      {isLight ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="5" />
          <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
    </button>
  );
}

/**
 * @deprecated Theme application is now owned by `useAppSettings` —
 * `applyAppSettingsToDom` runs on module load and on every store change. This
 * export is kept as a no-op for backward compatibility with any legacy import
 * site; safe to remove once all callers are migrated.
 */
export function initTheme(): void {
  return;
}
