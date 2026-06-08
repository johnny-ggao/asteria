/**
 * composer-fidelity-fixtures.ts — deterministic fixtures for Phase 5 pixel captures.
 */

import type { Connection } from "@vulture/protocol/src/v1/modelConfig";
import type { FileNodeData } from "../conv/files/types";

/** Mirrors design bundle MODEL_REGISTRY anthropic column (pages-conv.jsx L703-711). */
export const FIDELITY_MODEL_PROVIDERS: Connection[] = [
  {
    id: "openai",
    name: "OpenAI",
    kind: "openai-responses",
    enabled: true,
    models: [
      {
        id: "gpt-4o",
        modelRef: "openai/gpt-4o",
        name: "GPT-4o",
        reasoning: false,
        input: ["text"],
      },
      {
        id: "gpt-4o-mini",
        modelRef: "openai/gpt-4o-mini",
        name: "GPT-4o Mini",
        reasoning: false,
        input: ["text"],
      },
    ],
    authProfiles: [],
    authOrder: [],
  },
  {
    id: "anthropic",
    name: "Anthropic",
    kind: "anthropic",
    enabled: true,
    models: [
      {
        id: "claude-opus-4.5",
        modelRef: "anthropic/claude-opus-4.5",
        name: "Claude Opus 4.5",
        reasoning: true,
        input: ["text"],
      },
      {
        id: "claude-sonnet-4.5",
        modelRef: "anthropic/claude-sonnet-4.5",
        name: "Claude Sonnet 4.5",
        reasoning: true,
        input: ["text"],
      },
      {
        id: "claude-haiku-4.5",
        modelRef: "anthropic/claude-haiku-4.5",
        name: "Claude Haiku 4.5",
        reasoning: false,
        input: ["text"],
      },
      {
        id: "claude-3.7-sonnet",
        modelRef: "anthropic/claude-3.7-sonnet",
        name: "Claude 3.7 Sonnet",
        reasoning: true,
        input: ["text"],
      },
    ],
    authProfiles: [],
    authOrder: [],
  },
  {
    id: "google",
    name: "Google",
    kind: "google",
    enabled: true,
    models: [
      {
        id: "gemini-2.0-flash",
        modelRef: "google/gemini-2.0-flash",
        name: "Gemini 2.0 Flash",
        reasoning: false,
        input: ["text"],
      },
    ],
    authProfiles: [],
    authOrder: [],
  },
];

export const FIDELITY_SELECTED_MODEL_ID = "claude-sonnet-4.5";

/** Eight file rows for @ picker with filter "tok" (design pages-conv.jsx @ picker). */
export const FIDELITY_AT_FILE_FIXTURE: FileNodeData[] = [
  { type: "file", ext: "CSS", name: "tokens.css", meta: "shared/", absPath: "shared/tokens.css" },
  { type: "file", ext: "CSS", name: "tokens-linear.css", meta: "styles/", absPath: "styles/tokens-linear.css" },
  { type: "file", ext: "CSS", name: "tokens-density.css", meta: "styles/", absPath: "styles/tokens-density.css" },
  { type: "file", ext: "TS", name: "tokens.ts", meta: "src/theme/", absPath: "src/theme/tokens.ts" },
  { type: "file", ext: "JSON", name: "tokens.json", meta: "design/", absPath: "design/tokens.json" },
  { type: "file", ext: "MD", name: "TOKENS.md", meta: "docs/", absPath: "docs/TOKENS.md" },
  { type: "file", ext: "TS", name: "token-utils.ts", meta: "src/lib/", absPath: "src/lib/token-utils.ts" },
  { type: "file", ext: "CSS", name: "token-bridge.css", meta: "styles/", absPath: "styles/token-bridge.css" },
];

export const FIDELITY_WORKING_DIRECTORY = "/Users/demo/vulture-app";
