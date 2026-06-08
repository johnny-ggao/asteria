import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  OPENAPI_V1_ENDPOINTS,
  type OpenApiV1EndpointByOperationId,
} from "./generated/v1-endpoints";

type OpenApiOperation = {
  operationId?: string;
  deprecated?: boolean;
  requestBody?: unknown;
  responses?: Record<string, unknown>;
};

type OpenApiDoc = {
  openapi: string;
  paths: Record<string, Record<string, OpenApiOperation>>;
  components?: {
    schemas?: Record<string, unknown>;
    securitySchemes?: Record<string, unknown>;
  };
};

function readV1Doc(): OpenApiDoc {
  return JSON.parse(
    readFileSync(resolve(import.meta.dir, "../../openapi/v1.json"), "utf8"),
  ) as OpenApiDoc;
}

describe("OpenAPI v1", () => {
  test("documents core gateway REST paths", () => {
    const doc = readV1Doc();

    expect(doc.openapi).toBe("3.1.0");
    expect(Object.keys(doc.paths)).toContain("/v1/agents");
    expect(Object.keys(doc.paths)).toContain("/v1/workflows");
    expect(Object.keys(doc.paths)).toContain("/v1/conversations/{conversation_id}/workflows");
    expect(Object.keys(doc.paths)).toContain("/v1/conversations/{conversation_id}/context");
    expect(Object.keys(doc.paths)).toContain("/v1/workflows/{run_id}/trace");
    expect(Object.keys(doc.paths)).toContain("/v1/model-settings");
    expect(Object.keys(doc.paths)).toContain("/v1/run-logs");
    expect(Object.keys(doc.paths)).toContain("/v1/skills");
    expect(Object.keys(doc.paths)).toContain("/v1/skill-catalog");
    expect(Object.keys(doc.paths)).toContain("/v1/mcp/servers");
    expect(Object.keys(doc.paths)).toContain("/v1/im/status");
    expect(Object.keys(doc.paths)).toContain("/v1/im/pairings");
  });

  test("has unique operation ids for every operation", () => {
    const doc = readV1Doc();
    const operationIds = Object.values(doc.paths).flatMap((pathItem) =>
      Object.values(pathItem).map((operation) => operation.operationId),
    );

    expect(operationIds.every((id) => typeof id === "string" && id.length > 0)).toBe(true);
    expect(new Set(operationIds).size).toBe(operationIds.length);
  });

  test("schemas preserve schemas in components", () => {
    const doc = readV1Doc();

    // Check that schemas in components exist and CreateWorkflowRequest is present
    expect(doc.components?.schemas).toBeDefined();
    expect(doc.components?.schemas?.CreateWorkflowRequest).toBeDefined();

    // Workflow create requestBody should exist
    const createWorkflowOp = doc.paths["/v1/workflows"]?.post;
    expect(createWorkflowOp).toBeDefined();
    expect(createWorkflowOp?.requestBody).toBeDefined();
  });

  test("generated endpoint metadata matches documented operations", () => {
    const doc = readV1Doc();
    const operations = Object.entries(doc.paths).flatMap(([path, pathItem]) =>
      Object.entries(pathItem).map(([method, operation]) => ({
        operationId: operation.operationId,
        method: method.toUpperCase(),
        path,
        hasRequestBody: "requestBody" in operation,
        responseStatuses: Object.keys(operation.responses ?? {}).map(Number),
      })),
    );

    expect(OPENAPI_V1_ENDPOINTS).toHaveLength(operations.length);
    for (const operation of operations) {
      expect(OPENAPI_V1_ENDPOINTS).toContainEqual(expect.objectContaining(operation));
    }
  });

  test("generated endpoint types can select by operation id", () => {
    const endpoint: OpenApiV1EndpointByOperationId<"create_workflow_v1_workflows_post"> = {
      operationId: "create_workflow_v1_workflows_post",
      method: "POST",
      path: "/v1/workflows",
      tags: [],
      hasRequestBody: true,
      responseStatuses: [201, 422],
    };

    expect(endpoint.operationId).toBe("create_workflow_v1_workflows_post");
  });

  test("does not publish removed legacy run endpoints", () => {
    const doc = readV1Doc();
    expect(Object.keys(doc.paths).filter((path) => path === "/v1/runs" || path.startsWith("/v1/runs/"))).toEqual([]);
  });

  test("covers at least 30 distinct paths (FastAPI backend endpoints)", () => {
    const doc = readV1Doc();
    expect(Object.keys(doc.paths).length).toBeGreaterThanOrEqual(30);
  });

  test("covers at least 35 operations across all paths", () => {
    const doc = readV1Doc();
    const ops = Object.values(doc.paths).reduce((acc, pathItem) => acc + Object.keys(pathItem).length, 0);
    expect(ops).toBeGreaterThanOrEqual(35);
  });
});
