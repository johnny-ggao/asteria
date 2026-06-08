/**
 * SetMcp — MCP 服务器 settings section.
 * Ported from .design-handoff/project/shared/pages-rest.jsx SetMCP().
 * S11b: wired to real /v1/mcp/servers via RuntimeProvider context (liveData fallback DEMO pattern).
 * View/CSS frozen.
 */

import { useState, useEffect } from "react";
import { Block, FormRow, ToggleSimple, PdrawSection } from "./shared";
import { mcpServersApi } from "../../api/mcpServers";
import type { McpServer as McpServerDto } from "../../api/mcpServers";
import { useApiClient } from "../../runtime/RuntimeProvider";

interface McpEnvRow {
  k: string;
  v: string;
  secret: boolean;
}

interface McpTool {
  name: string;
  desc: string;
  schema: string;
  risk: "low" | "med" | "high";
}

interface McpServer {
  id: string;
  name: string;
  desc: string;
  type: "stdio" | "remote";
  status: "ok" | "off" | "err";
  tools: number;
  command?: string;
  args?: string[];
  env?: [string, string][];
  url?: string;
  autoStart?: boolean;
  confirm?: string;
  error?: string;
  toolList: McpTool[];
  log: { t: string; lvl: string; m: string }[];
  transport?: string;
}

const MCP_SERVERS: McpServer[] = [
  {
    id: "fs",
    name: "filesystem",
    desc: "读写本地文件、列目录、监控变更",
    type: "stdio",
    status: "ok",
    tools: 6,
    command: "npx",
    args: ["-y", "@modelcontextprotocol/server-filesystem", "/Users/leo/work"],
    env: [["ALLOWED_PATHS", "/Users/leo/work,/Users/leo/Documents"]],
    autoStart: true,
    confirm: "risky",
    toolList: [
      {
        name: "read_file",
        desc: "读取文件内容(UTF-8)",
        schema: "{ path: string }",
        risk: "low",
      },
      {
        name: "write_file",
        desc: "写入文件,覆盖已有内容",
        schema: "{ path: string, content: string }",
        risk: "high",
      },
      {
        name: "list_dir",
        desc: "列出目录子项",
        schema: "{ path: string, recursive?: boolean }",
        risk: "low",
      },
      {
        name: "grep",
        desc: "在目录中搜索正则",
        schema: "{ path: string, pattern: string }",
        risk: "low",
      },
      {
        name: "move",
        desc: "移动或重命名文件",
        schema: "{ from: string, to: string }",
        risk: "high",
      },
      {
        name: "delete",
        desc: "删除文件或空目录",
        schema: "{ path: string }",
        risk: "high",
      },
    ],
    log: [
      {
        t: "14:31:02",
        lvl: "info",
        m: "spawn npx @modelcontextprotocol/server-filesystem",
      },
      { t: "14:31:03", lvl: "info", m: "mcp/initialize · protocol 2024-11-05" },
      { t: "14:31:03", lvl: "info", m: "list_tools → 6 tools" },
      {
        t: "14:42:11",
        lvl: "tool",
        m: "read_file packages/desktop-ui/src/styles/00-base.css",
      },
      {
        t: "14:42:14",
        lvl: "tool",
        m: 'grep "scrollbar" desktop-ui/src/styles',
      },
    ],
  },
  {
    id: "pup",
    name: "puppeteer",
    desc: "驱动无头浏览器,截图、点击、抓取 DOM",
    type: "stdio",
    status: "ok",
    tools: 4,
    command: "npx",
    args: ["-y", "@modelcontextprotocol/server-puppeteer"],
    env: [],
    autoStart: true,
    confirm: "risky",
    toolList: [
      {
        name: "navigate",
        desc: "打开 URL",
        schema: "{ url: string }",
        risk: "low",
      },
      {
        name: "click",
        desc: "点击元素",
        schema: "{ selector: string }",
        risk: "med",
      },
      {
        name: "screenshot",
        desc: "截图",
        schema: "{ fullPage?: boolean }",
        risk: "low",
      },
      {
        name: "eval",
        desc: "在页面执行 JS",
        schema: "{ code: string }",
        risk: "high",
      },
    ],
    log: [
      { t: "14:18:09", lvl: "info", m: "puppeteer launched · headless" },
      {
        t: "14:25:33",
        lvl: "tool",
        m: "screenshot https://docs.example.com",
      },
    ],
  },
  {
    id: "gh",
    name: "github-mcp",
    desc: "读 issue / PR / 文件树,远程 SSE",
    type: "remote",
    status: "ok",
    tools: 12,
    url: "https://mcp.github.com",
    autoStart: true,
    confirm: "risky",
    transport: "sse",
    toolList: [
      {
        name: "list_repos",
        desc: "列出仓库",
        schema: "{ org?: string }",
        risk: "low",
      },
      {
        name: "read_file",
        desc: "读取仓库文件",
        schema: "{ repo: string, path: string }",
        risk: "low",
      },
      {
        name: "list_issues",
        desc: "列出 issue",
        schema: '{ repo: string, state?: "open"|"closed" }',
        risk: "low",
      },
      {
        name: "create_issue",
        desc: "创建 issue",
        schema: "{ repo: string, title: string, body?: string }",
        risk: "high",
      },
      {
        name: "list_prs",
        desc: "列出 PR",
        schema: "{ repo: string }",
        risk: "low",
      },
      {
        name: "merge_pr",
        desc: "合并 PR",
        schema: "{ repo: string, number: number }",
        risk: "high",
      },
    ],
    log: [
      {
        t: "13:02:11",
        lvl: "info",
        m: "connect → https://mcp.github.com (sse)",
      },
      { t: "13:02:11", lvl: "info", m: "auth ok" },
      {
        t: "14:55:02",
        lvl: "tool",
        m: "list_issues vulture/desktop-ui · 12 results",
      },
    ],
  },
  {
    id: "pgs",
    name: "postgres",
    desc: "只读查询本地 dev 数据库",
    type: "stdio",
    status: "off",
    tools: 3,
    command: "uvx",
    args: ["mcp-server-postgres", "postgresql://localhost:5432/dev"],
    env: [["PGDATABASE", "dev"]],
    autoStart: false,
    confirm: "all",
    toolList: [
      {
        name: "query",
        desc: "只读 SELECT 查询",
        schema: "{ sql: string }",
        risk: "med",
      },
      {
        name: "describe",
        desc: "描述表结构",
        schema: "{ table: string }",
        risk: "low",
      },
      {
        name: "list_tables",
        desc: "列出所有表",
        schema: "{}",
        risk: "low",
      },
    ],
    log: [{ t: "昨天 22:14", lvl: "info", m: "manually stopped" }],
  },
  {
    id: "mem",
    name: "memory-graph",
    desc: "本地知识图谱 · 启动失败",
    type: "stdio",
    status: "err",
    tools: 0,
    command: "memory-graph",
    args: ["--db", "~/.vulture/memory.db"],
    env: [],
    autoStart: true,
    confirm: "risky",
    error: "spawn memory-graph ENOENT",
    toolList: [],
    log: [
      { t: "14:00:01", lvl: "info", m: "spawn memory-graph" },
      { t: "14:00:01", lvl: "err", m: "spawn memory-graph ENOENT" },
      { t: "14:00:02", lvl: "err", m: "process exited code=127" },
      {
        t: "14:00:02",
        lvl: "info",
        m: "will retry in 30s · attempt 1/3",
      },
    ],
  },
];

// ── McpEnvList ─────────────────────────────────────────────────────────
function McpEnvList({ rows }: { rows: [string, string][] }) {
  const [list, setList] = useState<McpEnvRow[]>(() =>
    rows.length
      ? rows.map(([k, v]) => ({
          k,
          v,
          secret: /TOKEN|KEY|SECRET|PASS/i.test(k),
        }))
      : [],
  );

  const update = (i: number, patch: Partial<McpEnvRow>) =>
    setList((l) => l.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const remove = (i: number) => setList((l) => l.filter((_, j) => j !== i));
  const add = () => setList((l) => [...l, { k: "", v: "", secret: false }]);

  return (
    <div className="mcp-env-list">
      {list.length === 0 && (
        <div className="mcp-env-empty meta-mono">未声明任何环境变量</div>
      )}
      {list.map((r, i) => (
        <div key={i} className="mcp-env-row">
          <input
            className="input meta-mono mcp-env-k"
            value={r.k}
            onChange={(e) => update(i, { k: e.target.value })}
            placeholder="KEY"
            spellCheck={false}
          />
          <span className="mcp-env-eq meta-mono">=</span>
          <input
            className="input meta-mono mcp-env-v"
            type={r.secret ? "password" : "text"}
            value={r.v}
            onChange={(e) => update(i, { v: e.target.value })}
            placeholder="value"
            spellCheck={false}
          />
          <button
            type="button"
            className="btn-icon mcp-env-eye"
            onClick={() => update(i, { secret: !r.secret })}
            title={r.secret ? "显示" : "隐藏"}
          >
            {r.secret ? (
              <svg
                width="13"
                height="13"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              >
                <path d="M2 8s2.5-4.5 6-4.5S14 8 14 8s-2.5 4.5-6 4.5S2 8 2 8zM3 3l10 10" />
              </svg>
            ) : (
              <svg
                width="13"
                height="13"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              >
                <path d="M2 8s2.5-4.5 6-4.5S14 8 14 8s-2.5 4.5-6 4.5S2 8 2 8z" />
                <circle cx="8" cy="8" r="1.8" />
              </svg>
            )}
          </button>
          <button
            type="button"
            className="btn-icon mcp-env-x"
            onClick={() => remove(i)}
            title="删除"
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
            >
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>
      ))}
      <button type="button" className="btn btn-sm mcp-env-add" onClick={add}>
        <svg
          width="11"
          height="11"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M8 3v10M3 8h10" />
        </svg>
        添加变量
      </button>
    </div>
  );
}

// ── McpDrawer modal ────────────────────────────────────────────────────
function McpDrawer({
  srv,
  onClose,
}: {
  srv: McpServer | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!srv) {return;}
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {onClose();}
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [srv, onClose]);

  if (!srv) {return null;}
  return (
    <>
      <div className="amod-scrim" onClick={onClose} />
      <div className="amod amod-mcp" role="dialog" aria-modal="true">
        <header className="pdraw-h pdraw-h-add">
          <div
            className="pdraw-h-mark"
            style={{
              background: "oklch(0.94 0.05 268)",
              color: "oklch(0.5 0.16 268)",
              fontFamily: "var(--font-mono)",
            }}
          >
            {srv.type === "stdio" ? "⌘" : "↗"}
          </div>
          <div className="pdraw-h-text">
            <div className="pdraw-h-name">
              {srv.name}
              <span
                className="set2-auth-tag meta-mono"
                style={{ marginLeft: 8 }}
              >
                {srv.type === "stdio" ? "STDIO" : "流式 HTTP"}
              </span>
            </div>
            <div className="pdraw-h-sub meta-mono">
              {srv.status === "ok" && (
                <>
                  <span className="chip-dot is-ok" /> 运行中 · {srv.tools} 个工具
                </>
              )}
              {srv.status === "off" && <>已停用</>}
              {srv.status === "err" && (
                <>
                  <span className="chip-dot is-warn" /> 启动失败 · {srv.error}
                </>
              )}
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

        <div className="pdraw-body">
          <PdrawSection title="配置">
            <FormRow label="名称" hint="本地标识,可中文。">
              <input
                className="input meta-mono"
                defaultValue={srv.name}
                spellCheck={false}
              />
            </FormRow>
            <FormRow label="传输">
              <div className="seg">
                {(
                  [
                    ["stdio", "STDIO"],
                    ["http", "流式 HTTP"],
                  ] as [string, string][]
                ).map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    className={
                      "seg-btn" +
                      (srv.type === k ||
                      (srv.type === "remote" && k === "http")
                        ? " is-active"
                        : "")
                    }
                  >
                    {l}
                  </button>
                ))}
              </div>
            </FormRow>
            {srv.type === "stdio" ? (
              <>
                <FormRow
                  label="启动命令"
                  hint="可执行文件或 npx / uvx / python 等运行器。"
                >
                  <input
                    className="input meta-mono"
                    defaultValue={srv.command || "npx"}
                    placeholder="npx"
                    spellCheck={false}
                  />
                </FormRow>
                <FormRow label="参数" hint="每行一个,按顺序拼接。">
                  <textarea
                    className="input meta-mono mcp-args-ta"
                    rows={Math.max(3, (srv.args || []).length + 1)}
                    defaultValue={(srv.args || []).join("\n")}
                    placeholder={"-y\n@modelcontextprotocol/server-filesystem\n/Users/me/work"}
                    spellCheck={false}
                  />
                </FormRow>
              </>
            ) : (
              <FormRow
                label="端点 URL"
                hint="流式 HTTP / SSE 兼容的 MCP 服务地址。"
              >
                <input
                  className="input meta-mono"
                  defaultValue={srv.url || ""}
                  placeholder="https://mcp.example.com/v1"
                  spellCheck={false}
                />
              </FormRow>
            )}
            <FormRow
              label="环境变量"
              hint="只在子进程内可见,可在参数中用 ${KEY} 引用。"
            >
              <McpEnvList rows={srv.env || []} />
            </FormRow>
          </PdrawSection>
        </div>

        <footer className="pdraw-foot">
          <button className="btn btn-sm pdraw-danger">移除</button>
          <div style={{ flex: 1 }} />
          <button className="btn btn-sm" onClick={onClose}>
            取消
          </button>
          <button className="btn btn-primary btn-sm" onClick={onClose}>
            保存
          </button>
        </footer>
      </div>
    </>
  );
}

// ── AddMcpModal ────────────────────────────────────────────────────────
function AddMcpModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [transport, setTransport] = useState("stdio");
  const [command, setCommand] = useState("npx");
  const [argsText, setArgsText] = useState("");
  const [url, setUrl] = useState("");
  const [inherit, setInherit] = useState(true);

  useEffect(() => {
    if (!open) {return;}
    setName("");
    setTransport("stdio");
    setCommand("npx");
    setArgsText("");
    setUrl("");
    setInherit(true);
  }, [open]);

  useEffect(() => {
    if (!open) {return;}
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {onClose();}
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const ok =
    name.trim().length > 0 &&
    (transport === "stdio"
      ? command.trim().length > 0
      : url.trim().length > 0);

  if (!open) {return null;}
  return (
    <>
      <div className="amod-scrim" onClick={onClose} />
      <div className="amod" role="dialog" aria-modal="true">
        <header className="pdraw-h pdraw-h-add">
          <div className="pdraw-h-mark pdraw-h-mark-plus">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
          </div>
          <div className="pdraw-h-text">
            <div className="pdraw-h-name">添加 MCP 服务器</div>
            <div className="pdraw-h-sub meta-mono">
              填写命令或端点,保存后即可在智能体里挂载工具。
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

        <div className="pdraw-body">
          <PdrawSection title="配置">
            <FormRow label="名称" hint="本地标识,可中文。">
              <input
                className="input meta-mono"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例如:filesystem"
                spellCheck={false}
                autoFocus
              />
            </FormRow>

            <FormRow label="传输">
              <div className="seg" role="tablist">
                {(
                  [
                    ["stdio", "STDIO"],
                    ["http", "流式 HTTP"],
                  ] as [string, string][]
                ).map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    className={
                      "seg-btn" + (transport === k ? " is-active" : "")
                    }
                    onClick={() => setTransport(k)}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </FormRow>

            {transport === "stdio" ? (
              <>
                <FormRow
                  label="启动命令"
                  hint="可执行文件或 npx / uvx / python 等运行器。"
                >
                  <input
                    className="input meta-mono"
                    value={command}
                    onChange={(e) => setCommand(e.target.value)}
                    placeholder="npx"
                    spellCheck={false}
                  />
                </FormRow>
                <FormRow label="参数" hint="每行一个,按顺序拼接。">
                  <textarea
                    className="input meta-mono mcp-args-ta"
                    rows={4}
                    value={argsText}
                    onChange={(e) => setArgsText(e.target.value)}
                    placeholder={
                      "-y\n@modelcontextprotocol/server-filesystem\n/Users/me/work"
                    }
                    spellCheck={false}
                  />
                </FormRow>
              </>
            ) : (
              <FormRow
                label="端点 URL"
                hint="流式 HTTP / SSE 兼容的 MCP 服务地址。"
              >
                <input
                  className="input meta-mono"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://mcp.example.com/v1"
                  spellCheck={false}
                />
              </FormRow>
            )}

            <FormRow
              label="环境变量"
              hint="只在子进程内可见,可在参数中用 ${KEY} 引用。"
            >
              <McpEnvList rows={[]} />
            </FormRow>

            <FormRow
              label="环境变量传递"
              hint="将父进程的环境变量(如 PATH、HOME)继承到子进程。"
            >
              <ToggleSimple
                checked={inherit}
                onChange={() => setInherit((v) => !v)}
              />
            </FormRow>
          </PdrawSection>
        </div>

        <footer className="pdraw-foot">
          <div style={{ flex: 1 }} />
          <button className="btn btn-sm" onClick={onClose}>
            取消
          </button>
          <button
            className="btn btn-primary btn-sm"
            disabled={!ok}
            onClick={onClose}
          >
            添加
          </button>
        </footer>
      </div>
    </>
  );
}

/** Map protocol McpServerDto to local McpServer view-prop shape. View/CSS frozen. */
function dtoToMcpServer(dto: McpServerDto): McpServer {
  const status: McpServer["status"] = !dto.enabled
    ? "off"
    : dto.runtime.status === "connected"
      ? "ok"
      : dto.runtime.status === "failed"
        ? "err"
        : "off";
  return {
    id: dto.id,
    name: dto.name,
    desc: "",
    type: dto.transport === "stdio" ? "stdio" : "remote",
    status,
    tools: dto.runtime.toolCount,
    command: dto.command || undefined,
    args: dto.args.length > 0 ? dto.args : undefined,
    url: dto.url ?? undefined,
    autoStart: dto.required,
    error: dto.runtime.lastError ?? undefined,
    toolList: [],
    log: [],
  };
}

// ── SetMcp (main export) ───────────────────────────────────────────────
export function SetMcp() {
  const apiClient = useApiClient();
  const [liveServers, setLiveServers] = useState<McpServer[] | null>(null);
  const [openSrv, setOpenSrv] = useState<McpServer | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    if (!apiClient) {return;}
    let cancelled = false;
    mcpServersApi.list(apiClient).then((dtos) => {
      if (cancelled) {return;}
      setLiveServers(dtos.map(dtoToMcpServer));
    }).catch((err) => {
      if (!cancelled) {
        console.error("[SetMcp] failed to load MCP servers:", err);
      }
    });
    return () => { cancelled = true; };
  }, [apiClient]);

  const displayServers = liveServers ?? MCP_SERVERS;

  return (
    <div className="ed2-pane">
      <Block
        title="MCP 服务器"
        sub="Model Context Protocol。本地以子进程启动,远程通过 HTTPS / SSE 连接。点击行进入管理页面。"
        action={
          <button
            className="btn btn-sm btn-primary"
            onClick={() => setAddOpen(true)}
          >
            + 添加服务器
          </button>
        }
      >
        <div className="set2-list">
          {displayServers.map((s) => (
            <button
              key={s.id}
              type="button"
              className={
                "set2-row set2-row-btn" + (s.status === "off" ? " is-off" : "")
              }
              onClick={() => setOpenSrv(s)}
            >
              <div
                className="set2-row-mark"
                style={{
                  background: "oklch(0.94 0.05 268)",
                  color: "oklch(0.5 0.16 268)",
                  fontFamily: "var(--font-mono)",
                }}
              >
                {s.type === "stdio" ? "⌘" : "↗"}
              </div>
              <div className="set2-row-main">
                <div className="set2-row-name meta-mono">
                  {s.name}
                  <span
                    className="set2-auth-tag"
                    style={{ marginLeft: 8 }}
                  >
                    {s.type}
                  </span>
                </div>
                <div className="set2-row-meta">
                  {s.desc}
                  {s.status !== "err" && <> · {s.tools} 个工具</>}
                  {s.url && <> · {s.url}</>}
                  {s.error && <> · 错误: {s.error}</>}
                </div>
              </div>
              {s.status === "ok" && (
                <span className="chip chip-success">
                  <span className="chip-dot" />
                  运行中
                </span>
              )}
              {s.status === "off" && <span className="chip">已停用</span>}
              {s.status === "err" && (
                <span className="chip chip-warning">
                  <span className="chip-dot" />
                  启动失败
                </span>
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
          ))}
        </div>
      </Block>

      <Block title="全局" sub="对所有 MCP 服务器生效。">
        <FormRow label="工具调用确认" hint="高风险工具调用前会要求确认。">
          <select className="input" defaultValue="risky">
            <option value="off">从不</option>
            <option value="risky">高风险</option>
            <option value="all">总是</option>
          </select>
        </FormRow>
        <FormRow label="超时" hint="单次工具调用的最长执行时间。">
          <select className="input" defaultValue="30">
            <option>10 秒</option>
            <option>30 秒</option>
            <option>60 秒</option>
            <option>120 秒</option>
          </select>
        </FormRow>
      </Block>

      <McpDrawer srv={openSrv} onClose={() => setOpenSrv(null)} />
      <AddMcpModal open={addOpen} onClose={() => setAddOpen(false)} />
    </div>
  );
}
