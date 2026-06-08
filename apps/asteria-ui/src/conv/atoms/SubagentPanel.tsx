/**
 * SubagentPanel — inline delegated agent view (Slice 3).
 *
 * Design source: .design-handoff/project/shared/turn-block.jsx SubagentPanel
 *                .design-handoff/project/shared/conv-extra-4.css .sub-agent rules
 *
 * Left color bar: done=purple / running=orange / error=red
 * Head: 18px avatar + mono name + task + status badge
 * Log list: sub-steps with done/running/pending states; running has spinner
 * Output area: .sub-agent-output with .sao-section label
 * Bottom link: "查看完整对话 →"
 *
 * Path A: inline panel (non-modal, no portal) — per design/plan ratified decision.
 */

export interface SubagentLogRow {
  state: "done" | "running" | "pending";
  text: string;
  dt?: string;
}

export interface SubagentPanelProps {
  agent?: string;
  task?: string;
  note?: string;
  status?: "done" | "running" | "error";
  log?: SubagentLogRow[];
  output?: string;
}

export function SubagentPanel({
  agent = "verifier",
  task,
  note,
  status = "done",
  log,
  output,
}: SubagentPanelProps) {
  const finalStatus = status ?? "done";
  const isRunning = finalStatus === "running";
  const displayTask = task ?? note;
  const avatarLetter = (agent[0] ?? "S").toUpperCase();

  return (
    <div className={`sub-agent is-${finalStatus}`}>
      {/* head */}
      <div className="sub-agent-head">
        <span className="sub-agent-avatar">{avatarLetter}</span>
        <span className="sub-agent-name">{agent}</span>
        {displayTask && (
          <span className="sub-agent-task">{displayTask}</span>
        )}
        <span className={`sub-agent-status is-${finalStatus}`}>
          {isRunning ? (
            <>
              <span className="sas-spin" />
              运行中
            </>
          ) : finalStatus === "error" ? (
            "失败"
          ) : (
            "完成"
          )}
        </span>
      </div>

      {/* log list */}
      {log && log.length > 0 && (
        <ul className="sub-agent-log">
          {log.map((row, i) => (
            <li key={i} className={`sal-row is-${row.state}`}>
              <span className="sal-dot">
                {row.state === "running" ? (
                  <span className="sal-spin" />
                ) : row.state === "done" ? (
                  "✓"
                ) : (
                  "·"
                )}
              </span>
              <span className="sal-text">{row.text}</span>
              {row.dt && (
                <span className="sal-dt meta-mono">{row.dt}</span>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* output */}
      {output && (
        <div className="sub-agent-output">
          <div className="sao-section">输出</div>
          <div className="sao-body">{output}</div>
        </div>
      )}

      {/* "查看完整对话 →" link */}
      <button className="sub-agent-link" type="button">
        查看完整对话 →
      </button>
    </div>
  );
}
