/**
 * Todo / plan schemas published by the model-driven `WriteTodo` tool.
 *
 * Each call to `WriteTodo` replaces the previous todo list **wholesale** —
 * there are no incremental patches. The frontend treats every
 * `workflow.todo.updated` event as the new authoritative plan for the run,
 * and renders a single plan card per run (single-instance per run).
 *
 * Status semantics:
 *  - `pending`     — not started yet; render `content`.
 *  - `in_progress` — currently being worked on; render `activeForm`.
 *  - `completed`   — finished; render `content` (struck through / muted).
 *
 * `explanation` is a **call-level** field describing *why* this update was
 * issued — e.g. "reordered steps after the failing test", "dropped step 2
 * because the file already exists", or "accepting user's redirect". It is
 * `null` for routine progress updates that only flip a status without
 * reshaping the plan. The field is required by the schema (so OpenAI strict
 * mode accepts it) but its value is a nullable string so the model can opt
 * out per call.
 */
import { z } from "zod";

export const TodoStatusSchema = z.enum(["pending", "in_progress", "completed"]);
export type TodoStatus = z.infer<typeof TodoStatusSchema>;

export const TodoStepSchema = z
  .object({
    /** Imperative description shown when the step is pending or completed. */
    content: z.string().min(1),
    /** Present-tense form shown while the step is in_progress. */
    activeForm: z.string().min(1),
    status: TodoStatusSchema,
  })
  .strict();
export type TodoStep = z.infer<typeof TodoStepSchema>;

export const TodoListSchema = z
  .object({
    todos: z.array(TodoStepSchema),
    /**
     * Call-level rationale: WHY the plan changed this update. `null` for
     * routine status flips that don't reshape the plan. Required (not
     * optional) so OpenAI strict mode includes it in the JSON schema's
     * `required` array; nullable so models can express "no rationale".
     */
    explanation: z.string().nullable(),
  })
  .strict();
export type TodoList = z.infer<typeof TodoListSchema>;

/**
 * SSE event payload for `workflow.todo.updated`. Intentionally an alias
 * of `TodoListSchema` — the payload IS the list. Each call to the
 * WriteTodo tool replaces the previous todo list wholesale (no
 * incremental patches). If future events need extra event-only fields
 * (e.g. revision number), extend here:
 * `TodoListSchema.extend({ revision: z.number() }).strict()`.
 */
export const WorkflowTodoUpdatedPayloadSchema = TodoListSchema;
export type WorkflowTodoUpdatedPayload = z.infer<typeof WorkflowTodoUpdatedPayloadSchema>;
