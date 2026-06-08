/**
 * useModelCatalog.test.tsx — Phase 5 Plan 02 (D-M2).
 * Hook phase machine + modelSettingsApi.get integration.
 */

import { describe, it, expect, beforeEach, mock } from "bun:test";
import { renderHook, act, waitFor } from "@testing-library/react";
import type { ApiClient } from "../../../runtime/apiClient";
import type { Connection } from "@vulture/protocol/src/v1/modelConfig";

const mockGet = mock(
  (): Promise<{ connections: Connection[] }> =>
    Promise.resolve({ connections: [] }),
);

let apiClientStub: ApiClient | null = null;

mock.module("../../../runtime/RuntimeProvider", () => ({
  useApiClient: () => apiClientStub,
}));

mock.module("../../../api/modelSettings", () => ({
  modelSettingsApi: {
    get: (client: ApiClient) => mockGet(client),
  },
}));

import { useModelCatalog } from "../useModelCatalog";
import { MODEL_TAG_CATALOG, TAG_LABEL_ZH } from "../MODEL_TAG_CATALOG";

const SAMPLE_PROVIDER: Connection = {
  id: "openai",
  name: "OpenAI",
  kind: "openai-responses",
  enabled: true,
  models: [{ id: "gpt-4o", modelRef: "gpt-4o", name: "GPT-4o", reasoning: false, input: ["text"] }],
  authProfiles: [],
  authOrder: [],
};

function makeClient(): ApiClient {
  return {
    get: async () => ({}),
    post: async () => ({}),
    postForm: async () => ({}),
    put: async () => ({}),
    patch: async () => ({}),
    delete: async () => {},
    base: "http://127.0.0.1:9000",
    token: "test-token-1234567890123456789012345678901234567890",
  } as ApiClient;
}

beforeEach(() => {
  apiClientStub = null;
  mockGet.mockReset();
  mockGet.mockImplementation(() =>
    Promise.resolve({ connections: [] }),
  );
});

describe("useModelCatalog", () => {
  it("initial state is loading with empty catalog", () => {
    const { result } = renderHook(() => useModelCatalog());
    expect(result.current.phase).toBe("loading");
    expect(result.current.providers).toEqual([]);
  });

  it("loads providers when apiClient resolves", async () => {
    mockGet.mockImplementation(() =>
      Promise.resolve({
        connections: [SAMPLE_PROVIDER],
      }),
    );
    apiClientStub = makeClient();

    const { result } = renderHook(() => useModelCatalog());

    await waitFor(() => {
      expect(result.current.phase).toBe("loaded");
    });
    expect(result.current.providers).toHaveLength(1);
    expect(result.current.providers[0]?.id).toBe("openai");
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  it("sets phase to error when get rejects", async () => {
    mockGet.mockImplementation(() => Promise.reject(new Error("network")));
    apiClientStub = makeClient();

    const { result } = renderHook(() => useModelCatalog());

    await waitFor(() => {
      expect(result.current.phase).toBe("error");
    });
    expect(result.current.providers).toEqual([]);
  });

  it("refresh triggers a second get without reverting phase to loading", async () => {
    mockGet.mockImplementation(() =>
      Promise.resolve({
        connections: [SAMPLE_PROVIDER],
      }),
    );
    apiClientStub = makeClient();

    const { result } = renderHook(() => useModelCatalog());

    await waitFor(() => {
      expect(result.current.phase).toBe("loaded");
    });

    await act(async () => {
      await result.current.refresh();
    });

    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(result.current.phase).toBe("loaded");
  });
});

describe("MODEL_TAG_CATALOG", () => {
  it("maps claude-3-5-sonnet to reasoning, tool, vision", () => {
    expect(MODEL_TAG_CATALOG["claude-3-5-sonnet"]).toEqual(["reasoning", "tool", "vision"]);
  });

  it("maps gpt-4o-mini to include fast", () => {
    expect(MODEL_TAG_CATALOG["gpt-4o-mini"]).toContain("fast");
  });

  it("TAG_LABEL_ZH fast is Chinese", () => {
    expect(TAG_LABEL_ZH.fast).toBe("轻量");
  });
});
