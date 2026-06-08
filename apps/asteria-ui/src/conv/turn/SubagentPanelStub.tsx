/**
 * SubagentPanelStub — lightweight placeholder for SubagentPanel (full impl in S3).
 *
 * Design source: .design-handoff/project/shared/turn-block.jsx SubagentPanel
 *                .design-handoff/project/shared/conv-extra-4.css .sub-agent rules
 *
 * Stub renders: left color-bar (.sub-agent) + head (avatar + name + task + status badge).
 * Full log/output/"查看完整对话→" deferred to S3.
 */

interface SubagentPanelStubProps {
  agent?: string;
  task?: string;
  note?: string;
  status?: "done" | "running" | "error";
}

export function SubagentPanelStub({
  agent = "subagent",
  task,
  note,
  status = "done",
}: SubagentPanelStubProps) {
  const isRunning = status === "running";
  const label = task || note || "";
  const avatarLetter = agent[0]?.toUpperCase() ?? "S";

  return (
    <div className={`sub-agent is-${status}`}>
      <div className="sub-agent-head">
        <span className="sub-agent-avatar">{avatarLetter}</span>
        <span className="sub-agent-name">{agent}</span>
        {label && <span className="sub-agent-task">{label}</span>}
        <span className={`sub-agent-status is-${status}`}>
          {isRunning ? (
            <>
              <span className="sas-spin" />
              运行中
            </>
          ) : status === "error" ? (
            "失败"
          ) : (
            "完成"
          )}
        </span>
      </div>
    </div>
  );
}
