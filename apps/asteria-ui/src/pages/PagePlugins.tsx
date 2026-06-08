/**
 * PagePlugins — Plugins hub with skills merged as a top-level tab.
 * Legacy #skills redirects here with the skills tab selected.
 *
 * The plugins tab is wired to /v1/plugins (ADR-0015): it lists discovered
 * plugins, toggles each one's enabled state (deny-list persisted server-side),
 * and opens a read-only detail modal (GET /v1/plugins/{id}) showing the concrete
 * contributions a plugin ships — agents / skills / MCP connectors / prompt — plus
 * metadata and declared permissions. Falls back to an empty-state guide when no
 * plugin is installed (no demo data).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { Plugin, PluginDetail } from "@vulture/protocol/src/v1/plugin";
import type { NavId } from "../shell/Sidebar";
import { PageSkills } from "./PageSkills";
import { pluginsApi } from "../api/plugins";
import { useApiClient, useBootstrap } from "../runtime/RuntimeProvider";

export type PluginsPageTab = "skills" | "plugins";

interface PagePluginsProps {
  onNav: (id: NavId | "settings") => void;
  initialTab?: PluginsPageTab;
}

function pluginsHashForTab(tab: PluginsPageTab): string {
  return tab === "skills" ? "plugins?tab=skills" : "plugins";
}

function glyphFor(name: string): string {
  const ch = name.trim().charAt(0);
  return ch ? ch.toUpperCase() : "·";
}

/** One labelled group of contribution names; renders nothing when empty. */
function ContributionGroup({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) {return null;}
  return (
    <div className="plugin-detail-group">
      <div className="plugin-detail-group-label">{label}</div>
      <div className="plugin-detail-list">
        {items.map((it) => (
          <span key={it} className="plugin-contrib">
            {it}
          </span>
        ))}
      </div>
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="plugin-detail-meta-row">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

/** Plugin detail modal (mirrors PageSkills' .amod/.pdraw-* shape). Read-only
 * except for an uninstall action on user plugins, gated behind an inline confirm. */
function PluginDetailModal({
  detail,
  onClose,
  onUninstall,
  uninstallBusy,
}: {
  detail: PluginDetail | null;
  onClose: () => void;
  onUninstall: (id: string) => void;
  uninstallBusy: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  // Reset the confirm step whenever a different plugin opens or the modal closes.
  useEffect(() => {
    setConfirming(false);
  }, [detail]);
  if (detail === null) {return null;}
  const c = detail.contributionDetail;
  const empty =
    c.agents.length === 0 &&
    c.skills.length === 0 &&
    c.mcpServers.length === 0 &&
    !c.prompt;
  return (
    <>
      <div className="amod-scrim" onClick={onClose} />
      <div className="amod amod-plugin" role="dialog" aria-modal="true">
        <header className="pdraw-h">
          <div className="pdraw-h-mark meta-mono">{glyphFor(detail.name)}</div>
          <div className="pdraw-h-text">
            <div className="pdraw-h-name">
              <span>{detail.name}</span>
              <span className={"chip" + (detail.enabled ? " chip-success" : "")}>
                {detail.enabled ? "已启用" : "未启用"}
              </span>
            </div>
            <div className="pdraw-h-sub">{detail.description || "—"}</div>
          </div>
          <button className="btn-icon" onClick={onClose} title="关闭(Esc)" aria-label="关闭">
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <path d="M3 3l10 10M13 3L3 13" />
            </svg>
          </button>
        </header>
        <div className="pdraw-body">
          {detail.error !== null ? (
            <section className="pdraw-section">
              <div className="pdraw-section-body plugin-detail-error">{detail.error}</div>
            </section>
          ) : null}
          <section className="pdraw-section">
            <div className="pdraw-section-h">
              <h4 className="pdraw-section-title">贡献物</h4>
            </div>
            <div className="pdraw-section-body">
              <ContributionGroup label="智能体" items={c.agents} />
              <ContributionGroup label="技能" items={c.skills} />
              <ContributionGroup label="MCP 连接器" items={c.mcpServers} />
              <ContributionGroup label="提示词" items={c.prompt ? ["prompt.md"] : []} />
              {empty ? <p className="pdraw-empty">该插件未声明任何贡献物。</p> : null}
            </div>
          </section>
          <section className="pdraw-section">
            <div className="pdraw-section-h">
              <h4 className="pdraw-section-title">信息</h4>
            </div>
            <div className="pdraw-section-body plugin-detail-meta">
              <MetaRow label="版本" value={detail.version || "—"} />
              <MetaRow label="作者" value={detail.author || "—"} />
              <MetaRow label="分类" value={detail.category || "—"} />
              <MetaRow label="来源" value={detail.source} />
              {detail.tags.length > 0 ? (
                <MetaRow label="标签" value={detail.tags.join("、")} />
              ) : null}
            </div>
          </section>
          <section className="pdraw-section">
            <div className="pdraw-section-h">
              <h4 className="pdraw-section-title">权限</h4>
            </div>
            <div className="pdraw-section-body plugin-detail-meta">
              <MetaRow
                label="提示词注入"
                value={detail.permissions.promptInjection ? "是" : "否"}
              />
              <MetaRow label="网络" value={detail.permissions.network ? "是" : "否"} />
              <MetaRow
                label="文件系统"
                value={detail.permissions.filesystem ? "是" : "否"}
              />
            </div>
          </section>
        </div>
        <footer className="pdraw-foot">
          {detail.source === "user" ? (
            confirming ? (
              <div className="pdraw-foot-confirm">
                <span className="pdraw-foot-warn">确认卸载该插件?</span>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  disabled={uninstallBusy}
                  onClick={() => onUninstall(detail.id)}
                >
                  {uninstallBusy ? "卸载中…" : "确认卸载"}
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={uninstallBusy}
                  onClick={() => setConfirming(false)}
                >
                  取消
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-sm btn-danger plugin-uninstall-btn"
                onClick={() => setConfirming(true)}
              >
                卸载
              </button>
            )
          ) : null}
          <div style={{ flex: 1 }} />
          <button type="button" className="btn btn-sm" onClick={onClose}>
            关闭
          </button>
        </footer>
      </div>
    </>
  );
}

/** Plugins tab body — owns the live /v1/plugins data, toggles, and detail modal. */
function PluginsTab() {
  const apiClient = useApiClient();
  const { bootstrapped } = useBootstrap();
  const [plugins, setPlugins] = useState<Plugin[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [detail, setDetail] = useState<PluginDetail | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // Install/uninstall failures surface as a banner so the list is not wiped
  // (load failures still take over the whole tab via `error`).
  const [actionError, setActionError] = useState<string | null>(null);
  const [installBusy, setInstallBusy] = useState(false);
  const [uninstallBusy, setUninstallBusy] = useState(false);

  const reload = useCallback(() => {
    if (!apiClient || !bootstrapped) {return;}
    setError(null);
    pluginsApi
      .list(apiClient)
      .then((resp) => setPlugins(resp.items))
      .catch((err) =>
        setError(err instanceof Error ? err.message : "加载插件失败"),
      );
  }, [apiClient, bootstrapped]);

  useEffect(() => {
    reload();
  }, [reload]);

  const openDetail = useCallback(
    (plugin: Plugin) => {
      if (!apiClient) {return;}
      pluginsApi
        .detail(apiClient, plugin.id)
        .then(setDetail)
        .catch((err) =>
          setError(err instanceof Error ? err.message : "加载插件详情失败"),
        );
    },
    [apiClient],
  );

  const toggle = useCallback(
    (plugin: Plugin) => {
      if (!apiClient || busyId) {return;}
      const next = !plugin.enabled;
      setBusyId(plugin.id);
      // Optimistic flip; commit the server's authoritative row on success,
      // roll back to the prior enabled value on failure.
      setPlugins((cur) =>
        cur
          ? cur.map((p) => (p.id === plugin.id ? { ...p, enabled: next } : p))
          : cur,
      );
      const request = next
        ? pluginsApi.enable(apiClient, plugin.id)
        : pluginsApi.disable(apiClient, plugin.id);
      request
        .then((updated) =>
          setPlugins((cur) =>
            cur ? cur.map((p) => (p.id === updated.id ? updated : p)) : cur,
          ),
        )
        .catch((err) => {
          setPlugins((cur) =>
            cur
              ? cur.map((p) =>
                  p.id === plugin.id ? { ...p, enabled: plugin.enabled } : p,
                )
              : cur,
          );
          setError(err instanceof Error ? err.message : "切换插件状态失败");
        })
        .finally(() => setBusyId(null));
    },
    [apiClient, busyId],
  );

  const handleInstall = useCallback(
    async (file: File) => {
      if (!apiClient) {return;}
      setActionError(null);
      setInstallBusy(true);
      try {
        await pluginsApi.upload(apiClient, file);
        reload();
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "安装插件失败");
      } finally {
        setInstallBusy(false);
      }
    },
    [apiClient, reload],
  );

  const handleUninstall = useCallback(
    async (id: string) => {
      if (!apiClient) {return;}
      setActionError(null);
      setUninstallBusy(true);
      try {
        await pluginsApi.uninstall(apiClient, id);
        setDetail(null);
        reload();
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "卸载插件失败");
      } finally {
        setUninstallBusy(false);
      }
    },
    [apiClient, reload],
  );

  if (error !== null) {
    return (
      <div className="plugins-empty" role="alert">
        <p className="plugins-empty-title">插件加载失败</p>
        <p className="plugins-empty-hint">{error}</p>
        <button type="button" className="chip plugin-toggle" onClick={reload}>
          重试
        </button>
      </div>
    );
  }

  if (plugins === null) {
    return (
      <div className="plugins-empty">
        <p className="plugins-empty-hint">加载中…</p>
      </div>
    );
  }

  const toolbar = (
    <div className="plugins-toolbar">
      <input
        ref={fileRef}
        type="file"
        accept=".zip,application/zip"
        style={{ display: "none" }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {void handleInstall(f);}
          e.target.value = "";
        }}
      />
      <button
        type="button"
        className="btn btn-primary btn-sm"
        disabled={installBusy}
        onClick={() => fileRef.current?.click()}
      >
        {installBusy ? "安装中…" : "安装插件"}
      </button>
    </div>
  );

  return (
    <>
      {toolbar}
      {actionError !== null ? (
        <div className="plugins-action-error" role="alert">
          {actionError}
        </div>
      ) : null}
      {plugins.length === 0 ? (
        <div className="plugins-empty">
          <p className="plugins-empty-title">暂无插件</p>
          <p className="plugins-empty-hint">
            点击上方「安装插件」上传插件包(zip),或把插件目录放入应用配置目录的{" "}
            <code>plugins/</code> 文件夹后重启。一个插件可同时提供智能体、技能、MCP 连接器与提示词。
          </p>
        </div>
      ) : (
        <div className="plugins-grid" role="list">
          {plugins.map((p) => (
          <article
            key={p.id}
            className={"plugin-card" + (p.error !== null ? " plugin-card-error" : "")}
            role="listitem"
            tabIndex={0}
            onClick={() => openDetail(p)}
          >
            <div className="plugin-card-head">
              <span className="plugin-card-glyph meta-mono">{glyphFor(p.name)}</span>
              <button
                type="button"
                className={"chip plugin-toggle" + (p.enabled ? " chip-success" : "")}
                aria-pressed={p.enabled}
                disabled={busyId === p.id || p.error !== null}
                onClick={(e) => {
                  e.stopPropagation();
                  toggle(p);
                }}
              >
                {p.enabled ? "已启用" : "未启用"}
              </button>
            </div>
            <h3 className="plugin-card-name">{p.name}</h3>
            <p className="plugin-card-desc">
              {p.error !== null ? p.error : p.description || "—"}
            </p>
            <div className="plugin-card-foot">
              <span className="plugin-card-version meta-mono">{p.version || "—"}</span>
              <span className="plugin-card-contribs">
                {p.contributions.skills ? (
                  <span className="plugin-contrib">技能</span>
                ) : null}
                {p.contributions.mcp ? (
                  <span className="plugin-contrib">MCP</span>
                ) : null}
                {p.contributions.prompt ? (
                  <span className="plugin-contrib">提示词</span>
                ) : null}
              </span>
            </div>
          </article>
          ))}
        </div>
      )}
      <PluginDetailModal
        detail={detail}
        onClose={() => setDetail(null)}
        onUninstall={handleUninstall}
        uninstallBusy={uninstallBusy}
      />
    </>
  );
}

export function PagePlugins({ onNav, initialTab = "plugins" }: PagePluginsProps) {
  const [pageTab, setPageTab] = useState<PluginsPageTab>(initialTab);

  useEffect(() => {
    setPageTab(initialTab);
  }, [initialTab]);

  const selectTab = (tab: PluginsPageTab) => {
    setPageTab(tab);
    if (typeof window !== "undefined") {
      window.location.hash = pluginsHashForTab(tab);
    }
  };

  return (
    <div className={"plugins-page" + (pageTab === "skills" ? " plugins-page-tab-skills" : "")}>
      <div className="conn-tabs plugins-page-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          className={"conn-tab" + (pageTab === "skills" ? " is-active" : "")}
          aria-selected={pageTab === "skills"}
          onClick={() => selectTab("skills")}
        >
          技能
        </button>
        <button
          type="button"
          role="tab"
          className={"conn-tab" + (pageTab === "plugins" ? " is-active" : "")}
          aria-selected={pageTab === "plugins"}
          onClick={() => selectTab("plugins")}
        >
          插件
        </button>
      </div>

      {pageTab === "skills" ? (
        <PageSkills onNav={onNav} embedded />
      ) : (
        <PluginsTab />
      )}
    </div>
  );
}
