/**
 * EmptyState — conv empty page state (Slice 3).
 *
 * Design source: .design-handoff/project/shared/pages-conv.jsx StateSlice(kind='empty')
 *                .design-handoff/project/shared/conv-extra.css .state-slice.is-empty
 *
 * Layout: centered hero with selected-agent avatar picker.
 *
 * Per chat6 quiet style: left-aligned, no card decoration.
 */

import { AgentPickerButton, type AgentPickerAgent } from "../composer/AgentPickerButton";

interface EmptyStateProps {
  agents?: AgentPickerAgent[];
  selectedAgentId?: string | null;
  onSelectAgent?: (id: string) => void;
  agentsLoading?: boolean;
  agentsError?: string | null;
  onOpenAgentPicker?: () => void;
}

export function EmptyState({
  agents = [],
  selectedAgentId = null,
  onSelectAgent,
  agentsLoading = false,
  agentsError = null,
  onOpenAgentPicker,
}: EmptyStateProps = {}) {
  return (
    <div className="state-slice is-empty">
      <div className="hero">
        <AgentPickerButton
          agents={agents}
          selectedAgentId={selectedAgentId}
          onSelectAgent={onSelectAgent ?? (() => {})}
          variant="hero"
          agentsLoading={agentsLoading}
          agentsError={agentsError}
          onOpen={onOpenAgentPicker}
        />
        <h2>开始一段对话</h2>
        <p>
          把代码、设计稿、需求文档拖进来。她记得你的项目惯例，会主动调度子智能体。
        </p>
      </div>
    </div>
  );
}
