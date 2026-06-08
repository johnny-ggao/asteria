import { describe, expect, test } from "bun:test";
import {
  TodoListSchema,
  TodoStepSchema,
  WorkflowTodoUpdatedPayloadSchema,
} from "./todo";

describe("todo protocol schemas", () => {
  test("TodoStepSchema accepts a pending step", () => {
    const parsed = TodoStepSchema.parse({
      content: "Write the migration",
      activeForm: "Writing the migration",
      status: "pending",
    });

    expect(parsed.status).toBe("pending");
  });

  test("TodoStepSchema accepts an in_progress step", () => {
    const parsed = TodoStepSchema.parse({
      content: "Write the migration",
      activeForm: "Writing the migration",
      status: "in_progress",
    });

    expect(parsed.status).toBe("in_progress");
  });

  test("TodoStepSchema accepts a completed step", () => {
    const parsed = TodoStepSchema.parse({
      content: "Write the migration",
      activeForm: "Writing the migration",
      status: "completed",
    });

    expect(parsed.status).toBe("completed");
  });

  test("TodoStepSchema rejects unknown keys (strict mode) — including stray explanation", () => {
    // explanation moved to call/list level; rejecting it at the step level
    // is now part of the strict shape contract.
    expect(() =>
      TodoStepSchema.parse({
        content: "Write the migration",
        activeForm: "Writing the migration",
        status: "pending",
        explanation: "should no longer live here",
      }),
    ).toThrow();
  });

  test("TodoStepSchema rejects unknown keys (strict mode)", () => {
    expect(() =>
      TodoStepSchema.parse({
        content: "Write the migration",
        activeForm: "Writing the migration",
        status: "pending",
        priority: "high",
      }),
    ).toThrow();
  });

  test("TodoStepSchema rejects an empty content string", () => {
    expect(() =>
      TodoStepSchema.parse({
        content: "",
        activeForm: "Writing the migration",
        status: "pending",
      }),
    ).toThrow();
  });

  test("TodoStepSchema rejects an empty activeForm string", () => {
    expect(() =>
      TodoStepSchema.parse({
        content: "Write the migration",
        activeForm: "",
        status: "pending",
      }),
    ).toThrow();
  });

  test("TodoStepSchema rejects an unknown status", () => {
    expect(() =>
      TodoStepSchema.parse({
        content: "Write the migration",
        activeForm: "Writing the migration",
        status: "blocked",
      }),
    ).toThrow();
  });

  test("TodoListSchema accepts an empty array (clear the plan) with explanation null", () => {
    const parsed = TodoListSchema.parse({ todos: [], explanation: null });

    expect(parsed.todos).toEqual([]);
    expect(parsed.explanation).toBeNull();
  });

  test("TodoListSchema accepts explanation as a string", () => {
    const parsed = TodoListSchema.parse({
      todos: [],
      explanation: "Dropping step 2 because the file already exists.",
    });

    expect(parsed.explanation).toBe(
      "Dropping step 2 because the file already exists.",
    );
  });

  test("TodoListSchema accepts explanation as null", () => {
    const parsed = TodoListSchema.parse({
      todos: [
        {
          content: "Step",
          activeForm: "Doing step",
          status: "pending",
        },
      ],
      explanation: null,
    });

    expect(parsed.explanation).toBeNull();
  });

  test("TodoListSchema rejects a payload missing explanation (strict required)", () => {
    expect(() =>
      TodoListSchema.parse({
        todos: [],
      }),
    ).toThrow();
  });

  test("TodoListSchema rejects unknown keys (strict mode)", () => {
    expect(() =>
      TodoListSchema.parse({
        todos: [],
        explanation: null,
        revision: 3,
      }),
    ).toThrow();
  });

  test("WorkflowTodoUpdatedPayloadSchema accepts a sample payload", () => {
    const payload = {
      todos: [
        {
          content: "Draft the schema",
          activeForm: "Drafting the schema",
          status: "completed" as const,
        },
        {
          content: "Wire it into the gateway",
          activeForm: "Wiring it into the gateway",
          status: "in_progress" as const,
        },
        {
          content: "Render the plan card",
          activeForm: "Rendering the plan card",
          status: "pending" as const,
        },
      ],
      explanation: "Need to add a whitelist entry first.",
    };

    const parsed = WorkflowTodoUpdatedPayloadSchema.parse(payload);

    expect(parsed.todos).toHaveLength(3);
    expect(parsed.explanation).toBe("Need to add a whitelist entry first.");
  });
});
