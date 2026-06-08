/**
 * ModelPicker — two-tier model selection popover for composer bar (COMP-01).
 *
 * Left column: provider list (click-to-switch). Right column: models with
 * capability tags from MODEL_TAG_CATALOG. Data via useModelCatalog (D-M2).
 *
 * Anchored popover (per UI-SPEC §ModelPicker Visual Contract):
 *   bottom: calc(100% + 8px) right: 0 above trigger; not a centered modal.
 *   Pattern mirrors AgentPickerButton composer variant — outer wrap is
 *   `position: relative`, menu is its sibling rendered when `open` is true.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Connection } from "@vulture/protocol/src/v1/modelConfig";
import { useModelCatalog } from "./useModelCatalog";
import { MODEL_TAG_CATALOG, TAG_LABEL_ZH } from "./MODEL_TAG_CATALOG";

export interface ModelPickerProps {
  selectedModelId: string | null;
  onSelectModel: (modelId: string) => void;
  /** Fidelity capture only — fixture catalog bypasses useModelCatalog. */
  fidelityProviders?: Connection[];
  fidelityDefaultOpen?: boolean;
  fidelityHoverProviderId?: string;
}

const PROVIDER_TINTS: Record<string, string> = {
  openai: "linear-gradient(135deg, #10a37f, #0d8d6b)",
  anthropic: "linear-gradient(135deg, #ff9f43, #ff7e3a)",
  google: "linear-gradient(135deg, #4285f4, #1a73e8)",
};

function providerMark(provider: Connection): string {
  return provider.name.charAt(0).toUpperCase();
}

function providerTint(provider: Connection): string {
  return PROVIDER_TINTS[provider.id] ?? "linear-gradient(135deg, #6b7280, #374151)";
}

function findCatalogModel(
  providers: Connection[],
  modelKey: string | null,
): { provider: Connection; model: Connection["models"][number] } | null {
  if (!modelKey) {
    return null;
  }
  for (const provider of providers) {
    const model = provider.models.find(
      (entry) => entry.id === modelKey || entry.modelRef === modelKey,
    );
    if (model) {
      return { provider, model };
    }
  }
  return null;
}

function ChevronIcon() {
  return (
    <svg
      width="8"
      height="8"
      viewBox="0 0 10 10"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      <path d="M2 4l3 3 3-3" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      aria-hidden="true"
    >
      <path d="M3 8l4 4 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ModelPicker({
  selectedModelId,
  onSelectModel,
  fidelityProviders,
  fidelityDefaultOpen = false,
  fidelityHoverProviderId,
}: ModelPickerProps) {
  const { providers: catalogProviders, phase, refresh } = useModelCatalog();
  const providers = fidelityProviders ?? catalogProviders ?? [];
  const [open, setOpen] = useState(fidelityDefaultOpen);
  const [hoverProviderId, setHoverProviderId] = useState<string | null>(
    fidelityHoverProviderId ?? null,
  );
  const wrapRef = useRef<HTMLDivElement>(null);

  const catalogMatch = useMemo(
    () => findCatalogModel(providers, selectedModelId),
    [providers, selectedModelId],
  );
  const selectedProvider = catalogMatch?.provider ?? null;
  const selectedModelLabel = catalogMatch?.model.name ?? null;

  const activeProviderId =
    hoverProviderId ?? selectedProvider?.id ?? providers[0]?.id ?? null;

  const activeProvider = useMemo(
    () => providers.find((p) => p.id === activeProviderId) ?? null,
    [providers, activeProviderId],
  );

  function openMenu() {
    setHoverProviderId(selectedProvider?.id ?? providers[0]?.id ?? null);
    if (
      fidelityProviders === undefined &&
      (phase !== "loaded" || providers.length === 0)
    ) {
      void refresh();
    }
    setOpen(true);
  }

  const closeMenu = useCallback(() => {
    setOpen(false);
    setHoverProviderId(null);
  }, []);

  function toggleOpen() {
    if (open) {
      closeMenu();
      return;
    }
    openMenu();
  }

  function handleProviderSelect(providerId: string) {
    setHoverProviderId((prev) => (prev === providerId ? prev : providerId));
  }

  useEffect(() => {
    if (!open) {return;}
    function handleMouseDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        closeMenu();
      }
    }
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [open, closeMenu]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      closeMenu();
    }
  }

  function renderEmptyMenu() {
    return (
      <div
        className="cbtn-model-menu cbtn-model-menu--empty"
        role="status"
        aria-live="polite"
      >
        {phase === "loading"
          ? "加载模型列表…"
          : phase === "error"
            ? "无法加载模型列表"
            : "暂无可用模型，请先在设置中配置"}
      </div>
    );
  }

  function renderModelMenu() {
    return (
      <div className="cbtn-model-menu" role="listbox" aria-label="模型列表">
        <div className="cmm-col cmm-col-prov">
          {providers.map((p) => (
            <button
              key={p.id}
              type="button"
              className={
                "cmm-prov" +
                (p.id === activeProviderId ? " is-active" : "") +
                (p.id === selectedProvider?.id ? " is-selected" : "")
              }
              aria-pressed={p.id === activeProviderId}
              onClick={() => handleProviderSelect(p.id)}
            >
              <span
                className="cmm-mark"
                style={{ background: providerTint(p) }}
              >
                {providerMark(p)}
              </span>
              <span className="cmm-prov-name">{p.name}</span>
              <span className="cmm-prov-count">{p.models.length}</span>
            </button>
          ))}
        </div>

        <div className="cmm-col cmm-col-models">
          {activeProvider?.models.map((m) => {
            const tags = MODEL_TAG_CATALOG[m.id] ?? [];
            const isOn = catalogMatch?.model.id === m.id;
            return (
              <button
                key={m.id}
                type="button"
                className={"cmm-model" + (isOn ? " is-on" : "")}
                onClick={() => {
                  onSelectModel(m.id);
                  closeMenu();
                }}
              >
                <span className="cmm-model-head">
                  <span className="cmm-model-name">{m.name}</span>
                  {isOn && (
                    <span className="cmm-model-check" aria-hidden="true">
                      <CheckIcon />
                    </span>
                  )}
                </span>
                <span className="cmm-model-meta">
                  <span className="cmm-model-note">{m.modelRef}</span>
                  {tags.map((tag) => (
                    <span key={tag} className="cmm-tag">
                      {TAG_LABEL_ZH[tag]}
                    </span>
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  function renderMenuSurface(): ReactNode {
    if (providers.length === 0) {
      return renderEmptyMenu();
    }
    return renderModelMenu();
  }

  return (
    <div
      className="cbtn-model-wrap"
      ref={wrapRef}
      style={{ position: "relative" }}
      onKeyDown={handleKeyDown}
    >
      <button
        className="cbtn cbtn-model"
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggleOpen}
      >
        {selectedProvider && (
          <span
            className="cmm-mark"
            style={{ background: providerTint(selectedProvider) }}
          >
            {providerMark(selectedProvider)}
          </span>
        )}
        <span className="cbtn-model-label">
          {selectedModelLabel ?? selectedModelId ?? "选择模型"}
        </span>
        <ChevronIcon />
      </button>
      {open && renderMenuSurface()}
    </div>
  );
}
