/**
 * SetMemory — 记忆 settings section.
 * Reuses the existing settings IA, but swaps the static demo for live
 * `/v1/memory*` data: write switch, grouped entries, review queue, export.
 */

import { useEffect, useState } from "react";
import { memoryApi, type MemoryEntry, type MemoryReviewQueueEntry } from "../../api/memory";
import { useApiClient } from "../../runtime/RuntimeProvider";
import { Block, FormRow, ToggleSimple } from "./shared";

type ScopeGroup = "user" | "workspace" | "agent" | "project" | "conversation";

const SCOPE_ORDER: ScopeGroup[] = [
  "user",
  "workspace",
  "agent",
  "project",
  "conversation",
];

const SCOPE_LABEL: Record<ScopeGroup, string> = {
  user: "用户",
  workspace: "工作目录",
  agent: "智能体",
  project: "项目",
  conversation: "对话",
};

function formatUpdatedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {return value;}
  return date.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function describeEntry(entry: MemoryEntry) {
  const parts = [SCOPE_LABEL[entry.scope as ScopeGroup] ?? entry.scope];
  if (entry.userId) {parts.push(`user:${entry.userId}`);}
  if (entry.agentId) {parts.push(`agent:${entry.agentId}`);}
  if (entry.workspaceId) {parts.push(`workspace:${entry.workspaceId}`);}
  if (entry.conversationId) {parts.push(`conv:${entry.conversationId}`);}
  parts.push(formatUpdatedAt(entry.updatedAt));
  return parts.join(" · ");
}

function groupEntries(entries: MemoryEntry[]) {
  return SCOPE_ORDER.map((scope) => ({
    scope,
    label: SCOPE_LABEL[scope],
    items: entries.filter((entry) => entry.scope === scope),
  })).filter((group) => group.items.length > 0);
}

function triggerJsonDownload(filename: string, payload: unknown) {
  if (typeof document === "undefined" || typeof URL === "undefined") {return;}
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function SetMemory() {
  const apiClient = useApiClient();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [writeEnabled, setWriteEnabled] = useState(true);
  const [memories, setMemories] = useState<MemoryEntry[]>([]);
  const [reviewQueue, setReviewQueue] = useState<MemoryReviewQueueEntry[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!apiClient) {
      setLoading(false);
      setError("等待运行时连接后加载记忆管理。");
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    void Promise.all([
      memoryApi.list(apiClient),
      memoryApi.listReviewQueue(apiClient),
      memoryApi.getSettings(apiClient),
    ])
      .then(([items, queue, settings]) => {
        if (cancelled) {return;}
        setMemories(items);
        setReviewQueue(queue);
        setWriteEnabled(settings.writeEnabled);
        setExportStatus(null);
      })
      .catch((cause) => {
        if (cancelled) {return;}
        console.error("[SetMemory] load failed", cause);
        setError(cause instanceof Error ? cause.message : "加载记忆失败");
      })
      .finally(() => {
        if (!cancelled) {setLoading(false);}
      });
    return () => {
      cancelled = true;
    };
  }, [apiClient]);

  async function handleToggleWriteEnabled() {
    if (!apiClient || busyKey === "settings") {return;}
    const next = !writeEnabled;
    setBusyKey("settings");
    setWriteEnabled(next);
    try {
      const settings = await memoryApi.updateSettings(apiClient, {
        writeEnabled: next,
      });
      setWriteEnabled(settings.writeEnabled);
    } catch (cause) {
      console.error("[SetMemory] updateSettings failed", cause);
      setWriteEnabled(!next);
      setError(cause instanceof Error ? cause.message : "更新记忆设置失败");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDeleteMemory(entry: MemoryEntry) {
    if (!apiClient || busyKey) {return;}
    setBusyKey(`delete:${entry.id}`);
    setError(null);
    try {
      await memoryApi.delete(apiClient, entry.id);
      setMemories((prev) => prev.filter((item) => item.id !== entry.id));
    } catch (cause) {
      console.error("[SetMemory] delete failed", cause);
      setError(cause instanceof Error ? cause.message : "删除记忆失败");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleApprove(entry: MemoryReviewQueueEntry) {
    if (!apiClient || busyKey) {return;}
    setBusyKey(`approve:${entry.id}`);
    setError(null);
    try {
      const result = await memoryApi.approveReview(apiClient, entry.id, {
        reviewedBy: "operator",
      });
      setReviewQueue((prev) => prev.filter((item) => item.id !== entry.id));
      if (result.memory) {
        const memory = result.memory;
        setMemories((prev) => {
          const filtered = prev.filter((item) => item.id !== memory.id);
          return [memory, ...filtered];
        });
      }
    } catch (cause) {
      console.error("[SetMemory] approveReview failed", cause);
      setError(cause instanceof Error ? cause.message : "批准记忆失败");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleReject(entry: MemoryReviewQueueEntry) {
    if (!apiClient || busyKey) {return;}
    setBusyKey(`reject:${entry.id}`);
    setError(null);
    try {
      await memoryApi.rejectReview(apiClient, entry.id, { reviewedBy: "operator" });
      setReviewQueue((prev) => prev.filter((item) => item.id !== entry.id));
    } catch (cause) {
      console.error("[SetMemory] rejectReview failed", cause);
      setError(cause instanceof Error ? cause.message : "拒绝记忆失败");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleExport() {
    if (!apiClient || busyKey === "export") {return;}
    setBusyKey("export");
    setError(null);
    try {
      const exported = await memoryApi.exportAll(apiClient);
      triggerJsonDownload("vulture-memory-export.json", exported);
      setExportStatus(`已导出 ${exported.metadata.count} 条记忆`);
    } catch (cause) {
      console.error("[SetMemory] export failed", cause);
      setError(cause instanceof Error ? cause.message : "导出记忆失败");
    } finally {
      setBusyKey(null);
    }
  }

  const grouped = groupEntries(memories);

  return (
    <div className="ed2-pane">
      <Block title="长期记忆" sub="智能体跨对话记住的内容。">
        <FormRow
          label="启用记忆写入"
          hint="关闭后，不再写入新记忆；已有记忆和 provenance 读取保持可用。"
        >
          <ToggleSimple checked={writeEnabled} onChange={handleToggleWriteEnabled} />
        </FormRow>
      </Block>

      <Block
        title={`已记住 ${memories.length} 条`}
        sub={loading ? "正在加载记忆条目…" : "按作用域分组展示，删除会走后端隐私传播链路。"}
        action={
          <button
            className="btn btn-sm"
            type="button"
            disabled={!apiClient || busyKey === "export"}
            onClick={() => void handleExport()}
          >
            导出 JSON
          </button>
        }
      >
        {error && (
          <div className="form-row">
            <div className="form-row-lhs">
              <div className="form-row-label">加载状态</div>
              <div className="form-row-hint">{error}</div>
            </div>
          </div>
        )}
        {exportStatus && (
          <div className="form-row">
            <div className="form-row-lhs">
              <div className="form-row-label">导出结果</div>
              <div className="form-row-hint">{exportStatus}</div>
            </div>
          </div>
        )}
        <div className="set2-list" aria-busy={loading ? "true" : undefined}>
          {!loading && grouped.length === 0 && (
            <div className="set2-row is-off">
              <div className="set2-row-main">
                <div className="set2-row-name">暂无长期记忆</div>
                <div className="set2-row-meta">后端写入开启后，这里会显示真实记忆与 provenance 来源。</div>
              </div>
            </div>
          )}
          {grouped.map((group) => (
            <div key={group.scope}>
              <div className="set2-row-meta" style={{ padding: "8px 4px 6px" }}>
                {group.label}
              </div>
              {group.items.map((entry) => (
                <div key={entry.id} className="set2-row">
                  <div className="set2-row-mark">{group.label[0]}</div>
                  <div className="set2-row-main">
                    <div className="set2-row-name">{entry.key}: {entry.value}</div>
                    <div className="set2-row-meta meta-mono">{describeEntry(entry)}</div>
                  </div>
                  <button
                    className="btn btn-sm"
                    type="button"
                    disabled={busyKey === `delete:${entry.id}`}
                    onClick={() => void handleDeleteMemory(entry)}
                  >
                    删除
                  </button>
                </div>
              ))}
            </div>
          ))}
        </div>
      </Block>

      <Block
        title={`待审核 ${reviewQueue.length} 条`}
        sub="低置信度写入候选会先进入审核队列。批准后转正，拒绝后保留审计痕迹。"
      >
        <div className="set2-list" aria-busy={loading ? "true" : undefined}>
          {!loading && reviewQueue.length === 0 && (
            <div className="set2-row is-off">
              <div className="set2-row-main">
                <div className="set2-row-name">当前没有待审核候选</div>
                <div className="set2-row-meta">新的低置信度记忆建议会在这里排队。</div>
              </div>
            </div>
          )}
          {reviewQueue.map((entry) => (
            <div key={entry.id} className="set2-row">
              <div className="set2-row-mark">审</div>
              <div className="set2-row-main">
                <div className="set2-row-name">{entry.key}: {entry.proposedValue}</div>
                <div className="set2-row-meta meta-mono">
                  {SCOPE_LABEL[entry.scope as ScopeGroup] ?? entry.scope} · {entry.source} · {formatUpdatedAt(entry.createdAt)}
                </div>
              </div>
              <button
                className="btn btn-sm"
                type="button"
                disabled={busyKey === `approve:${entry.id}`}
                onClick={() => void handleApprove(entry)}
              >
                批准
              </button>
              <button
                className="btn btn-sm"
                type="button"
                disabled={busyKey === `reject:${entry.id}`}
                onClick={() => void handleReject(entry)}
              >
                拒绝
              </button>
            </div>
          ))}
        </div>
      </Block>
    </div>
  );
}
