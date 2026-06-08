import { describe, expect, test } from "bun:test";
import {
  buildOpenApiV1Path,
  getOpenApiV1Endpoint,
  OPENAPI_V1_ENDPOINTS_BY_OPERATION_ID,
  type OpenApiV1PathParams,
} from "./client";

describe("OpenAPI v1 client registry", () => {
  test("looks up endpoint metadata by operation id", () => {
    expect(getOpenApiV1Endpoint("create_workflow_v1_workflows_post")).toEqual({
      operationId: "create_workflow_v1_workflows_post",
      method: "POST",
      path: "/v1/workflows",
      tags: [],
      hasRequestBody: true,
      responseStatuses: [201, 422],
    });
    expect(OPENAPI_V1_ENDPOINTS_BY_OPERATION_ID.get_profile_v1_profile_get.method).toBe("GET");
  });

  test("builds paths with encoded route parameters", () => {
    expect(buildOpenApiV1Path("get_agent_v1_agents__agent_id__get", { agent_id: "local work/agent" })).toBe(
      "/v1/agents/local%20work%2Fagent",
    );
    expect(buildOpenApiV1Path("get_conversation_workflows_v1_conversations__conversation_id__workflows_get", { conversation_id: "c-1" })).toBe(
      "/v1/conversations/c-1/workflows",
    );
    expect(buildOpenApiV1Path("get_profile_v1_profile_get")).toBe("/v1/profile");
  });

  test("throws when a required route parameter is missing at runtime", () => {
    expect(() =>
      buildOpenApiV1Path("get_agent_v1_agents__agent_id__get", {} as OpenApiV1PathParams<"get_agent_v1_agents__agent_id__get">),
    ).toThrow("missing OpenAPI path parameter 'agent_id'");
  });
});
