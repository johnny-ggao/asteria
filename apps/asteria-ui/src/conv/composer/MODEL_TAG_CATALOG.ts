/**
 * MODEL_TAG_CATALOG — static model id → capability tags (D-M3).
 * User-approved defaults; Plan 03 ModelPicker consumes this map.
 */

export type ModelTag = "fast" | "reasoning" | "vision" | "tool";

export const MODEL_TAG_CATALOG: Record<string, readonly ModelTag[]> = {
  "gpt-4o": ["fast", "tool", "vision"],
  "gpt-4o-mini": ["fast", "tool", "vision"],
  "claude-3-5-sonnet": ["reasoning", "tool", "vision"],
  "claude-3-5-sonnet-20241022": ["reasoning", "tool", "vision"],
  "o1": ["reasoning"],
  "o1-mini": ["reasoning"],
  "o1-preview": ["reasoning"],
  "gemini-2.0-flash": ["fast", "tool", "vision"],
  "gemini-2.0-flash-exp": ["fast", "tool", "vision"],
  "llama3": ["fast"],
  "llama3.1": ["fast"],
  "llama3.2": ["fast"],
};

export const TAG_LABEL_ZH: Record<ModelTag, string> = {
  fast: "轻量",
  reasoning: "推理",
  vision: "多模态",
  tool: "工具",
};

export function tagsFor(modelId: string): readonly ModelTag[] {
  return MODEL_TAG_CATALOG[modelId] ?? [];
}
