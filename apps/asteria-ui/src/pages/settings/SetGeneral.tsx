/**
 * SetGeneral — 通用 settings section.
 * Ported from .design-handoff/project/shared/pages-rest.jsx SetGeneral().
 * Phase 2 SHELL-01..03: 5 user-visible preferences
 * (theme/sidebar-glass/chat-bg/composer-shrink/language) all driven by
 * useAppSettings zustand store. No Save button — every setter mutates the
 * store immediately, persist middleware writes localStorage, and the store
 * subscriber writes the matching `<html>` data-* attributes (see 02-01
 * `applyAppSettingsToDom`).
 *
 * Density/accent/sidebar/card variants are locked; no tweaks panel.
 */

import { useEffect } from "react";
import { Block, FormRow, ToggleSimple } from "./shared";
import { useAppSettings, type Theme, type ChatBg, type Language } from "../../stores/useAppSettings";

export function SetGeneral() {
  const theme = useAppSettings((s) => s.theme);
  const setTheme = useAppSettings((s) => s.setTheme);
  const sidebarGlass = useAppSettings((s) => s.sidebarGlass);
  const setSidebarGlass = useAppSettings((s) => s.setSidebarGlass);
  const chatBg = useAppSettings((s) => s.chatBg);
  const setChatBg = useAppSettings((s) => s.setChatBg);
  const composerShrink = useAppSettings((s) => s.composerShrink);
  const setComposerShrink = useAppSettings((s) => s.setComposerShrink);
  const language = useAppSettings((s) => s.language);
  const setLanguage = useAppSettings((s) => s.setLanguage);

  useEffect(() => {
    // Phase 1 ThemeToggle 旧路径写过 .no-sidebar-glass classList;Phase 2 cascade
    // 改为 data-sidebar-glass,一次性清理 stale class 避免 cascade 双写。
    document.documentElement.classList.remove("no-sidebar-glass");
  }, []);

  return (
    <div className="ed2-pane">
      <Block title="偏好" sub="主题、语言与界面外观。">
        <FormRow label="语言" hint="选择界面显示语言。">
          <div className="set-pref-select">
            <svg
              width="13"
              height="13"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <circle cx="8" cy="8" r="6" />
              <path d="M2 8h12M8 2c2 2 3 4 3 6s-1 4-3 6c-2-2-3-4-3-6s1-4 3-6" />
            </svg>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
            >
              <option value="zh">中文</option>
              <option value="en">English</option>
              <option value="ja">日本語</option>
            </select>
            <svg
              width="10"
              height="10"
              viewBox="0 0 10 10"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M2 4l3 3 3-3" />
            </svg>
          </div>
        </FormRow>

        <FormRow label="外观" hint="选择 Vulture 的外观风格,或跟随系统。">
          <div className="seg seg-lg">
            {(
              [
                ["light", "浅色"],
                ["dark", "深色"],
                ["system", "跟随系统"],
              ] as [Theme, string][]
            ).map(([k, l]) => (
              <button
                key={k}
                type="button"
                className={"seg-btn" + (theme === k ? " is-active" : "")}
                onClick={() => setTheme(k)}
              >
                {l}
              </button>
            ))}
          </div>
        </FormRow>

        <FormRow
          label="侧边栏毛玻璃效果"
          hint="禁用时,侧边栏使用与主内容区匹配的纯色背景。"
        >
          <ToggleSimple
            checked={sidebarGlass}
            onChange={() => setSidebarGlass(!sidebarGlass)}
          />
        </FormRow>

        <FormRow label="聊天背景" hint="对话区域的背景样式。">
          <div className="set-bg-picker">
            {(
              [
                { id: "plain", label: "纯色", swatch: <div className="set-bg-swatch-plain" /> },
                { id: "dots", label: "圆点", swatch: <div className="set-bg-swatch-dots" /> },
                { id: "grid", label: "网格", swatch: <div className="set-bg-swatch-grid" /> },
              ] as { id: ChatBg; label: string; swatch: JSX.Element }[]
            ).map((o) => (
              <button
                key={o.id}
                type="button"
                className={"set-bg-opt" + (chatBg === o.id ? " is-picked" : "")}
                onClick={() => setChatBg(o.id)}
              >
                <div className="set-bg-swatch">{o.swatch}</div>
                <div className="set-bg-lbl">{o.label}</div>
              </button>
            ))}
          </div>
        </FormRow>

        <FormRow
          label="输入框随滚动缩小"
          hint="浏览历史消息时输入框逐步缩小,聚焦时恢复展开。"
        >
          <ToggleSimple
            checked={composerShrink}
            onChange={() => setComposerShrink(!composerShrink)}
          />
        </FormRow>
      </Block>
    </div>
  );
}
