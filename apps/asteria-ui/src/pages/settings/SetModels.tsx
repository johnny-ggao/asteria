/**
 * SetModels — 模型 settings section.
 * Ported from .design-handoff/project/shared/pages-rest.jsx SetModels().
 *
 * Phase 6 D-02 / D-03:
 *  - ProviderModal was inlined here (L28-660 historically). Now extracted to
 *    `./ProviderModal.tsx` and rendered through Phase 5 Modal host
 *    (`<Modal size="large">`). Only the provider list + setOpenProv trigger
 *    + Modal-host wrapping live here.
 */

import { useState, useEffect, useMemo, useRef } from "react";
import { Block } from "./shared";
import { useModelCatalog } from "../../conv/composer/useModelCatalog";
import { Modal } from "../../components/modal/Modal";
import type { Provider } from "./ProviderModal";
import { ProviderModal } from "./ProviderModal";
import { AddConnectionModal } from "./AddConnectionModal";

function dtoToProvider(dto: any): Provider {
  const hasConnectedProfile = dto.authProfiles.some((p: any) => p.status === "configured");
  const modelNames = dto.models.map((m: any) => m.name);
  return {
    id: dto.id,
    name: dto.name,
    mark: dto.name.charAt(0).toUpperCase(),
    tint: "oklch(0.82 0.08 268 / 0.18)",
    detail: `${modelNames.length} 个模型`,
    status: hasConnectedProfile || (dto.enabled === true && dto.auth === "none") ? "ok" : "off",
    auth: dto.auth === "oauth" ? "oauth" : "apiKey",
    endpoint: dto.baseUrl ?? undefined,
    models: modelNames,
    authProfiles: dto.authProfiles,
  };
}

export function SetModels() {
  const { phase, providers: catalogProviders, refresh } = useModelCatalog();
  const providers = useMemo(
    () => catalogProviders.map(dtoToProvider),
    [catalogProviders],
  );
  const [openProv, setOpenProv] = useState<Provider | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  // triggerRefs: per-row button refs so Modal host can return focus to the
  // exact row trigger when the dialog closes.
  const triggerRefs = useRef<Map<string, HTMLButtonElement | null>>(new Map());
  const activeTriggerRef = useRef<HTMLElement | null>(null);
  const addTriggerRef = useRef<HTMLButtonElement | null>(null);

  // Phase 6 plan 06-03 — pixel-fidelity harness hook: when the URL carries
  // `?fidelity=provider-modal[-dark]` auto-open the anthropic ProviderModal
  // for Wave 5 screenshots. Empty credentials = no secrets surface.
  useEffect(() => {
    if (typeof window === "undefined" || openProv) {return;}
    const fidelity = new URLSearchParams(window.location.search).get("fidelity");
    if (fidelity !== "provider-modal" && fidelity !== "provider-modal-dark") {return;}
    const anthropic = providers.find((p) => p.id === "anthropic");
    if (anthropic) {setOpenProv(anthropic);}
  }, [providers, openProv]);

  useEffect(() => {
    if (!openProv) {
      return;
    }
    const updatedProv = providers.find((p) => p.id === openProv.id);
    if (
      updatedProv &&
      (updatedProv.status !== openProv.status ||
        updatedProv.detail !== openProv.detail ||
        updatedProv.endpoint !== openProv.endpoint)
    ) {
      setOpenProv(updatedProv);
    }
  }, [catalogProviders, openProv, providers]);

  if (phase === "loading") {
    return (
      <div className="ed2-pane">
        <Block title="提供商" sub="智能体可以从已启用的提供商里选模型。点击卡片配置或连接。">
          <div className="set2-list" aria-busy="true">
            {[1, 2, 3].map((i) => (
              <div key={i} className="set2-row is-off is-loading" aria-hidden="true">
                <div className="set2-row-mark is-skeleton" />
                <div className="set2-row-main">
                  <div className="set2-row-name is-skeleton" />
                  <div className="set2-row-meta is-skeleton" />
                </div>
                <span className="chip is-skeleton" />
              </div>
            ))}
          </div>
        </Block>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className="ed2-pane">
        <Block title="提供商" sub="智能体可以从已启用的提供商里选模型。点击卡片配置或连接。">
          <div className="msg-error" role="alert">
            <div className="msg-error-title">加载提供商失败</div>
            <div className="msg-error-body">
              无法读取模型设置，请检查后端是否在运行，然后重试。
            </div>
            <button className="btn btn-sm" onClick={() => void refresh()} type="button">
              重试
            </button>
          </div>
        </Block>
      </div>
    );
  }

  return (
    <div className="ed2-pane">
      <Block
        title="提供商"
        sub="智能体可以从已启用的提供商里选模型。点击卡片配置或连接。"
        action={
          <button
            className="btn btn-sm"
            type="button"
            ref={addTriggerRef}
            onClick={() => {
              activeTriggerRef.current = addTriggerRef.current;
              setAddOpen(true);
            }}
          >
            <span className="btn-prefix">+</span>添加连接
          </button>
        }
      >
        <div className="set2-list">
          {providers.map((p) => {
            return (
              <button
                key={p.id}
                type="button"
                ref={(el) => {
                  triggerRefs.current.set(p.id, el);
                }}
                className={
                  "set2-row set2-row-btn" + (p.status === "off" ? " is-off" : "")
                }
                onClick={() => {
                  activeTriggerRef.current = triggerRefs.current.get(p.id) ?? null;
                  setOpenProv(p);
                }}
              >
                <div
                  className="set2-row-mark"
                  data-prov-tint={p.tint}
                >
                  {p.mark}
                </div>
                <div className="set2-row-main">
                  <div className="set2-row-name">
                    {p.name}
                    <span className="set2-auth-tag meta-mono">
                      {p.auth === "apiKey" ? "API Key" : "OAuth"}
                    </span>
                  </div>
                  <div className="set2-row-meta meta-mono">{p.detail}</div>
                </div>
                {p.status === "ok" ? (
                  <span className="chip chip-success">
                    <span className="chip-dot" />
                    已连接
                  </span>
                ) : (
                  <span className="chip">未连接</span>
                )}
                <svg
                  className="set2-row-caret"
                  width="14"
                  height="14"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                >
                  <path d="M6 4l4 4-4 4" />
                </svg>
              </button>
            );
          })}
        </div>
      </Block>

      <Modal
        open={openProv !== null}
        size="large"
        triggerRef={activeTriggerRef as React.RefObject<HTMLElement>}
        onClose={() => setOpenProv(null)}
      >
        {openProv && (
          <ProviderModal
            prov={openProv}
            onClose={() => setOpenProv(null)}
            onRefresh={refresh}
          />
        )}
      </Modal>

      <Modal
        open={addOpen}
        size="large"
        triggerRef={activeTriggerRef as React.RefObject<HTMLElement>}
        onClose={() => setAddOpen(false)}
      >
        {addOpen && (
          <AddConnectionModal
            onClose={() => setAddOpen(false)}
            onCreated={refresh}
          />
        )}
      </Modal>
    </div>
  );
}
