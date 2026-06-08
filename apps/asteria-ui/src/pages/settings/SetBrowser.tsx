/**
 * SetBrowser — 浏览器 settings section (static demo data, real wiring in S11).
 * Ported from .design-handoff/project/shared/pages-rest.jsx SetBrowser().
 * Includes extension guide modal and CDP guide modal (static/demo only).
 */

import { useState, useEffect } from "react";
import { Block, ToggleSimple } from "./shared";

// ── Helper: CopyChip ───────────────────────────────────────────────────
function CopyChip({
  label,
  copyValue,
}: {
  label: string;
  copyValue?: string;
}) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    try {
      navigator.clipboard?.writeText(copyValue || label);
    } catch (_e) {
      /* noop */
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };
  return (
    <button
      type="button"
      className="guide-copychip meta-mono"
      onClick={copy}
    >
      <span className="guide-copychip-text">{label}</span>
      <span className="guide-copychip-action">
        {copied ? (
          <>
            <svg
              width="13"
              height="13"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M3 8l4 4 6-8" />
            </svg>
            已复制
          </>
        ) : (
          <>
            <svg
              width="13"
              height="13"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <rect x="5" y="5" width="8" height="9" rx="1.2" />
              <path d="M3 11V3a1 1 0 0 1 1-1h7" />
            </svg>
            复制
          </>
        )}
      </span>
    </button>
  );
}

function CopyButton({ value, label = "复制" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    try {
      navigator.clipboard?.writeText(value);
    } catch (_e) {
      /* noop */
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };
  return (
    <button type="button" className="btn btn-sm" onClick={copy}>
      {copied ? (
        <>
          <svg
            width="13"
            height="13"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M3 8l4 4 6-8" />
          </svg>
          已复制
        </>
      ) : (
        <>
          <svg
            width="13"
            height="13"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <rect x="5" y="5" width="8" height="9" rx="1.2" />
            <path d="M3 11V3a1 1 0 0 1 1-1h7" />
          </svg>
          {label}
        </>
      )}
    </button>
  );
}

// ── GuideStep ──────────────────────────────────────────────────────────
function GuideStep({
  num,
  title,
  children,
}: {
  num: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="guide-step guide-step-card">
      <div className="guide-step-h">
        <div className="guide-step-num">{num}</div>
        <h4 className="guide-step-title">{title}</h4>
      </div>
      <div className="guide-step-body">{children}</div>
    </section>
  );
}

// ── BrowserExtGuideModal ───────────────────────────────────────────────
const EXT_PATH =
  "/Applications/Vulture.app/Contents/Resources/chrome-extension/vulture-browser-relay";
const EXT_URL = "chrome://extensions";

function BrowserExtGuideModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) {return;}
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {onClose();}
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) {return null;}
  return (
    <>
      <div className="amod-scrim" onClick={onClose} />
      <div className="amod amod-guide" role="dialog" aria-modal="true">
        <header className="pdraw-h pdraw-h-add">
          <div className="pdraw-h-mark guide-h-mark">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
            >
              <rect x="3" y="4" width="8" height="8" rx="1.2" />
              <rect x="13" y="4" width="8" height="8" rx="1.2" />
              <rect x="13" y="14" width="8" height="6" rx="1.2" />
              <path d="M3 14v6h8v-6" />
            </svg>
          </div>
          <div className="pdraw-h-text">
            <div className="pdraw-h-name">通过扩展连接 Google Chrome</div>
            <div className="pdraw-h-sub meta-mono">3 步完成,约 1 分钟。</div>
          </div>
          <button className="btn-icon" onClick={onClose} title="关闭(Esc)">
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
            >
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </header>

        <div className="pdraw-body guide-body">
          <div className="guide-steps">
          <GuideStep num={1} title="打开 Chrome 扩展管理页面并启用开发者模式">
            <p className="guide-p">
              复制下面的地址,在 Chrome 地址栏打开,然后开启右上角的{" "}
              <b>开发者模式</b>。
            </p>
            <CopyChip label={EXT_URL} copyValue={EXT_URL} />
            <div
              className="guide-screenshot guide-screenshot-devmode"
              aria-hidden="true"
            >
              <div className="guide-ss-top">
                <span className="guide-ss-crumb meta-mono">
                  chrome://extensions
                </span>
                <div className="guide-ss-dev">
                  <span className="guide-ss-dev-l">开发者模式</span>
                  <span className="guide-ss-toggle is-on">
                    <span className="guide-ss-knob" />
                  </span>
                </div>
              </div>
              <div className="guide-ss-bar">
                <button className="guide-ss-btn">加载已解压的扩展程序</button>
                <button className="guide-ss-btn guide-ss-btn-ghost">
                  打包扩展程序
                </button>
                <button className="guide-ss-btn guide-ss-btn-ghost">更新</button>
              </div>
            </div>
          </GuideStep>

          <GuideStep num={2} title="打开扩展文件夹">
            <p className="guide-p">
              用 Finder 打开下面这个文件夹,或复制路径备用。
            </p>
            <div className="guide-path-block">
              <code className="guide-path meta-mono" title={EXT_PATH}>
                <span className="guide-path-dim">
                  …/Resources/chrome-extension/
                </span>
                <span className="guide-path-em">vulture-browser-relay</span>
              </code>
              <div className="guide-actions">
                <button className="btn btn-sm" type="button">
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  >
                    <path d="M2 4h4l1.5 1.5H14V13H2z" />
                  </svg>
                  打开文件夹
                </button>
                <CopyButton value={EXT_PATH} label="复制路径" />
              </div>
            </div>
          </GuideStep>

          <GuideStep num={3} title="将扩展文件夹拖入 Chrome">
            <p className="guide-p">
              把{" "}
              <code className="guide-code">vulture-browser-relay</code>{" "}
              文件夹拖到{" "}
              <code className="guide-code">chrome://extensions</code>{" "}
              页面上,Chrome 会立即安装。
            </p>
            <div className="guide-dragdemo" aria-hidden="true">
              <div className="guide-dragdemo-folder">
                <svg
                  width="22"
                  height="18"
                  viewBox="0 0 22 18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                >
                  <path
                    d="M1 4h6l2 2h12v10H1z"
                    fill="oklch(0.9 0.06 65 / 0.45)"
                  />
                  <path d="M1 4h6l2 2h12v10H1z" />
                </svg>
                <span className="meta-mono">vulture-browser-relay</span>
              </div>
              <svg
                className="guide-dragdemo-arrow"
                width="48"
                height="14"
                viewBox="0 0 48 14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeDasharray="2.5 3"
              >
                <path d="M2 7h40M38 3l4 4-4 4" />
              </svg>
              <div className="guide-dragdemo-target">
                <span className="meta-mono guide-dragdemo-target-l">
                  chrome://extensions
                </span>
                <span className="guide-dragdemo-hint">拖放到这里</span>
              </div>
            </div>
          </GuideStep>
          </div>
        </div>

        <footer className="guide-foot">
          <p className="guide-foot-note">
            遇到问题？请确认已开启「开发者模式」并重启 Chrome 后重试。
          </p>
          <div className="guide-foot-actions">
            <button className="btn btn-primary btn-sm" type="button" onClick={onClose}>
              我已完成
            </button>
          </div>
        </footer>
      </div>
    </>
  );
}

// ── BrowserCdpGuideModal ───────────────────────────────────────────────
function BrowserCdpGuideModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [port, setPort] = useState(9222);
  const [isolated, setIsolated] = useState(true);
  const [phase, setPhase] = useState<"idle" | "launching" | "connected">(
    "idle",
  );
  const [showCmd, setShowCmd] = useState(false);

  useEffect(() => {
    if (!open) {return;}
    setPort(9222);
    setIsolated(true);
    setPhase("idle");
    setShowCmd(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {onClose();}
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const cmd = [
    "/Applications/Google\\ Chrome.app/Contents/MacOS/Google\\ Chrome",
    `--remote-debugging-port=${port}`,
    isolated ? "--user-data-dir=~/.vulture/chrome-cdp-profile" : null,
  ]
    .filter(Boolean)
    .join(" \\\n  ");

  const wsUrl = `ws://127.0.0.1:${port}`;

  const launch = () => {
    setPhase("launching");
    setTimeout(() => setPhase("connected"), 1600);
  };

  if (!open) {return null;}
  return (
    <>
      <div className="amod-scrim" onClick={onClose} />
      <div className="amod amod-guide" role="dialog" aria-modal="true">
        <header className="pdraw-h pdraw-h-add">
          <div className="pdraw-h-mark guide-h-mark">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
            </svg>
          </div>
          <div className="pdraw-h-text">
            <div className="pdraw-h-name">通过 CDP 直连 Google Chrome</div>
            <div className="pdraw-h-sub meta-mono">
              Chrome DevTools Protocol · 3 步完成,约 30 秒。
            </div>
          </div>
          <button className="btn-icon" onClick={onClose} title="关闭(Esc)">
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
            >
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </header>

        <div className="pdraw-body guide-body">
          <div className="guide-steps">
          <GuideStep num={1} title="选择调试端口和 profile">
            <p className="guide-p">
              使用独立 profile 可与日常 Chrome 并行运行,互不干扰。端口冲突时改用
              9223 / 9224。
            </p>
            <div className="cdp-grid">
              <div className="cdp-field">
                <span className="cdp-label">端口</span>
                <input
                  className="input cdp-port meta-mono"
                  type="number"
                  min={1024}
                  max={65535}
                  value={port}
                  onChange={(e) =>
                    setPort(parseInt(e.target.value, 10) || 9222)
                  }
                />
              </div>
              <div className="cdp-field">
                <span className="cdp-label">独立 profile</span>
                <ToggleSimple
                  checked={isolated}
                  onChange={() => setIsolated((v) => !v)}
                />
                <span className="cdp-hint meta-mono">推荐</span>
              </div>
            </div>
            {!isolated && (
              <div className="cdp-warn">
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                >
                  <path d="M8 1l7 13H1zM8 6v4M8 12.5v.5" />
                </svg>
                <span>
                  关闭独立 profile 后,启动前请<b>完全退出</b>当前 Chrome,否则调试端口不会生效。
                </span>
              </div>
            )}
          </GuideStep>

          <GuideStep num={2} title="以调试模式启动 Chrome">
            <p className="guide-p">
              Vulture 会用上面的参数启动一个 Chrome 实例。也可以折叠下面的命令在终端手动启动。
            </p>
            <div className="cdp-launch-row">
              <button
                className="btn btn-primary btn-sm cdp-launch-btn"
                onClick={launch}
                disabled={phase !== "idle"}
              >
                {phase === "idle" && (
                  <>
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                    >
                      <path d="M4 3v10l8-5z" />
                    </svg>
                    启动 Chrome
                  </>
                )}
                {phase === "launching" && (
                  <>
                    <span className="amod-spin" />
                    正在启动…
                  </>
                )}
                {phase === "connected" && (
                  <>
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M3 8l4 4 6-8" />
                    </svg>
                    Chrome 已启动
                  </>
                )}
              </button>
              <button
                type="button"
                className="cdp-toggle-cmd"
                onClick={() => setShowCmd((v) => !v)}
              >
                {showCmd ? "收起命令" : "查看手动启动命令"}
                <svg
                  width="10"
                  height="10"
                  viewBox="0 0 10 10"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  style={{
                    transform: showCmd ? "rotate(180deg)" : "none",
                    transition: "transform 120ms",
                  }}
                >
                  <path d="M2 4l3 3 3-3" />
                </svg>
              </button>
            </div>
            {showCmd && (
              <div className="cdp-cmd-wrap">
                <pre className="cdp-cmd meta-mono">{cmd}</pre>
                <div className="cdp-cmd-foot">
                  <span className="meta-mono cdp-cmd-os">macOS · zsh / bash</span>
                  <div style={{ flex: 1 }} />
                  <CopyButton value={cmd} label="复制命令" />
                </div>
              </div>
            )}
          </GuideStep>

          <GuideStep num={3} title="等待 Asteria 自动连接">
            <p className="guide-p">
              Asteria 通过 WebSocket 接管 Chrome,无需重启。连接成功后顶部状态会变为「已连接」。
            </p>
            <CopyChip label={wsUrl} copyValue={wsUrl} />
            <div className={"cdp-status cdp-status-" + phase}>
              <span className="cdp-status-dot" />
              <span className="cdp-status-text">
                {phase === "idle" && <>等待启动…</>}
                {phase === "launching" && (
                  <>
                    已启动,正在握手{" "}
                    <span className="meta-mono">/json/version</span>
                  </>
                )}
                {phase === "connected" && (
                  <>已连接 · Chrome M147 · 1 个标签页</>
                )}
              </span>
              {phase === "connected" && (
                <span className="cdp-status-rtt meta-mono">RTT 4 ms</span>
              )}
            </div>
          </GuideStep>
          </div>
        </div>

        <footer className="guide-foot">
          <p className="guide-foot-note">
            启动失败多为端口占用；若 Chrome 一闪而过，请先完全退出 Chrome 再重试。
          </p>
          <div className="guide-foot-actions">
            <button
              className="btn btn-primary btn-sm"
              type="button"
              disabled={phase !== "connected"}
              onClick={onClose}
            >
              完成
            </button>
          </div>
        </footer>
      </div>
    </>
  );
}

// ── SetBrowser (main export) ───────────────────────────────────────────
export function SetBrowser() {
  const chrome = {
    name: "Google Chrome",
    mark: "GC",
    tint: "oklch(0.94 0.04 25)",
    hue: "oklch(0.6 0.18 25)",
    version: "147.0.7727.138",
    engine: "Chromium",
    m: "M147",
    state: "in-use",
  };

  const [extGuideOpen, setExtGuideOpen] = useState(false);
  const [cdpGuideOpen, setCdpGuideOpen] = useState(false);

  return (
    <div className="ed2-pane">
      <div className="brw-env">
        <div className="brw-env-h">系统环境</div>
        <div className="brw-env-row">
          <svg
            width="13"
            height="13"
            viewBox="0 0 16 16"
            fill="currentColor"
          >
            <path d="M11.2 8.4c0-1.5 1-2.4 1.4-2.6-.8-1.1-2-1.3-2.4-1.3-1-.1-2 .6-2.5.6-.5 0-1.3-.6-2.2-.6-1.2 0-2.3.7-2.9 1.8-1.2 2.2-.3 5.4.9 7.2.6.9 1.3 1.9 2.2 1.8.9 0 1.2-.6 2.3-.6 1.1 0 1.4.6 2.3.6 1 0 1.6-.9 2.1-1.8.7-1 1-2 1-2-.1 0-2-.7-2.2-2.9zM9.5 3.4c.5-.6.8-1.4.7-2.2-.7 0-1.5.5-2 1-.4.5-.8 1.3-.7 2 .8.1 1.6-.4 2-.8z" />
          </svg>
          <span className="brw-env-os">macOS</span>
          <span className="brw-env-v meta-mono">25.5.0</span>
          <span className="brw-env-sep">|</span>
          <span className="brw-env-l">系统架构</span>
          <span className="brw-env-v meta-mono">arm64</span>
        </div>
      </div>

      <Block
        title="浏览器列表"
        action={
          <button className="btn btn-sm">
            <svg
              width="12"
              height="12"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <path d="M14 8a6 6 0 1 1-1.7-4.2M14 3v3h-3" />
            </svg>
            重新扫描
          </button>
        }
      >
        <div className="brw-list">
          {/* primary expanded card */}
          <div className="brw-card brw-card-active">
            <div className="brw-card-head">
              <div
                className="brw-card-mark"
                style={{ background: chrome.tint, color: chrome.hue }}
              >
                {chrome.mark}
              </div>
              <div className="brw-card-id">
                <div className="brw-card-name">
                  {chrome.name}
                  <span
                    className="chip chip-brand"
                    style={{ marginLeft: 8 }}
                  >
                    使用中
                  </span>
                </div>
                <div className="brw-card-meta">
                  <span className="brw-pill">{chrome.m}</span>
                  <span className="meta-mono">{chrome.version}</span>
                  <span className="brw-env-sep">|</span>
                  <span
                    className="meta-mono"
                    style={{ color: "var(--text-3)" }}
                  >
                    {chrome.engine}
                  </span>
                </div>
              </div>
              <button className="btn-icon" title="收起">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                >
                  <path d="M3 10l5-5 5 5" />
                </svg>
              </button>
            </div>
            <div className="brw-card-body">
              <div className="brw-card-tag">
                功能最完整 — 支持扩展中继和 CDP 直连两种方式。
              </div>

              <div className="brw-method brw-method-ok">
                <div className="brw-method-h">
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  >
                    <rect x="2" y="3" width="5" height="5" rx="1" />
                    <rect x="9" y="3" width="5" height="5" rx="1" />
                    <rect x="9" y="10" width="5" height="3" rx="1" />
                    <path d="M2 10v3h5v-3" />
                  </svg>
                  <span className="brw-method-name">通过扩展连接</span>
                  <span className="chip chip-brand" style={{ marginLeft: 6 }}>
                    推荐
                  </span>
                  <div style={{ flex: 1 }} />
                  <button
                    className="btn btn-sm"
                    onClick={() => setExtGuideOpen(true)}
                  >
                    连接引导
                  </button>
                </div>
                <div className="brw-method-desc">
                  通过浏览器扩展连接,适用于所有 Chromium 浏览器。
                </div>
                <div className="brw-method-status">
                  <span className="brw-dot is-ok" />
                  已连接 · 22 个标签页
                </div>
              </div>

              <div className="brw-method">
                <div className="brw-method-h">
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  >
                    <path d="M5 4l-3 4 3 4M11 4l3 4-3 4" />
                  </svg>
                  <span className="brw-method-name">CDP 直连</span>
                  <span className="chip" style={{ marginLeft: 6 }}>
                    Beta
                  </span>
                  <div style={{ flex: 1 }} />
                  <button
                    className="btn btn-sm"
                    onClick={() => setCdpGuideOpen(true)}
                  >
                    配置引导
                  </button>
                </div>
                <div className="brw-method-desc">
                  通过 Chrome DevTools Protocol 直连,推荐 Chrome M144+。
                </div>
                <div className="brw-method-status">
                  <span className="brw-dot is-ok" />
                  Chrome M147 ≥ M144,版本符合要求
                </div>
                <div className="brw-method-status">
                  <span className="brw-dot" />
                  未检测到 CDP 连接
                </div>
              </div>
            </div>
          </div>
        </div>
      </Block>

      <Block
        title="最大打开页面数量"
        sub="限制智能体通过浏览器工具同时打开的最大标签页数量。达到上限后需先关闭已有标签页才能打开新的。"
        action={
          <input
            className="input"
            type="number"
            defaultValue={20}
            style={{
              width: 96,
              textAlign: "center",
              fontVariantNumeric: "tabular-nums",
            }}
          />
        }
      />

      <Block
        title="最大保留页面数量"
        sub="限制智能体退出时可保留的标签页数量。使用 retain=true 打开的页面在子任务结束时不会被自动关闭。"
        action={
          <input
            className="input"
            type="number"
            defaultValue={10}
            style={{
              width: 96,
              textAlign: "center",
              fontVariantNumeric: "tabular-nums",
            }}
          />
        }
      />

      <BrowserExtGuideModal
        open={extGuideOpen}
        onClose={() => setExtGuideOpen(false)}
      />
      <BrowserCdpGuideModal
        open={cdpGuideOpen}
        onClose={() => setCdpGuideOpen(false)}
      />
    </div>
  );
}
