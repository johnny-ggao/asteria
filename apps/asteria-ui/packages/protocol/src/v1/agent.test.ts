import { describe, expect, it, test } from "bun:test";
import {
  AgentCoreFileResponseSchema,
  AgentCoreFilesResponseSchema,
  AgentCoreFileSchema,
  AgentListResponseSchema,
  AgentSchema,
  AgentToneSchema,
  AgentToolNameSchema,
  PutAgentCoreFileRequestSchema,
  SaveAgentRequestSchema,
  type Agent,
} from "./agent";
// AgentCreateSourceSchema is imported separately to ensure it is a named export.
// If the export is absent the describe block below will fail at parse time.
import * as agentModule from "./agent";
import type { Workspace } from "./workspace";

const ws: Workspace = {
  id: "vulture" as Workspace["id"],
  name: "Vulture",
  path: "/tmp/vulture",
  createdAt: "2026-04-26T00:00:00.000Z" as Workspace["createdAt"],
  updatedAt: "2026-04-26T00:00:00.000Z" as Workspace["updatedAt"],
};

const sampleAgent: Agent = {
  id: "local-work-agent" as Agent["id"],
  name: "Local Work Agent",
  description: "General assistant",
  model: "gpt-5.4",
  reasoning: "medium",
  tools: ["shell.exec" as Agent["tools"][number]],
  toolPreset: "none",
  toolInclude: ["shell.exec" as Agent["tools"][number]],
  toolExclude: [],
  skills: [{ name: "csv-insights", version: "1.0.0" }],
  workers: [],
  workerOnly: false,
  workspace: ws,
  instructions: "Be concise.",
  createdAt: "2026-04-26T00:00:00.000Z" as Agent["createdAt"],
  updatedAt: "2026-04-26T00:00:00.000Z" as Agent["updatedAt"],
};

describe("Agent schema", () => {
  test("parses a valid agent", () => {
    expect(AgentSchema.parse(sampleAgent)).toEqual(sampleAgent);
  });

  test("workerOnly defaults to false when omitted (ADR-0015 stage 3)", () => {
    const base = { ...sampleAgent } as Record<string, unknown>;
    delete base.workerOnly;
    expect((AgentSchema.parse(base) as Agent).workerOnly).toBe(false);
  });

  test("workerOnly accepts an explicit boolean (ADR-0015 stage 3)", () => {
    expect(
      AgentSchema.parse({ ...sampleAgent, workerOnly: true }).workerOnly,
    ).toBe(true);
  });

  test("accepts configured string tool ids", () => {
    const parsed = AgentSchema.parse({
      ...sampleAgent,
      tools: ["file.write", "mcp.docs.search"],
    });
    expect(parsed.tools).toEqual(["file.write", "mcp.docs.search"]);
  });

  test("rejects blank tool ids", () => {
    expect(() => AgentSchema.parse({ ...sampleAgent, tools: [""] })).toThrow();
    expect(() => AgentSchema.parse({ ...sampleAgent, tools: ["   "] })).toThrow();
  });

  test("rejects unknown reasoning level", () => {
    expect(() =>
      AgentSchema.parse({ ...sampleAgent, reasoning: "extreme" }),
    ).toThrow();
  });

  test("SaveAgentRequest accepts optional workspace", () => {
    const req = SaveAgentRequestSchema.parse({
      id: "x",
      name: "X",
      description: "x",
      model: "gpt-5.4",
      reasoning: "low",
      tools: [],
      instructions: "x",
    });
    expect(req.workspace).toBeUndefined();
  });

  test("SaveAgentRequest accepts optional skills allowlist", () => {
    const req = SaveAgentRequestSchema.parse({
      id: "x",
      name: "X",
      description: "x",
      model: "gpt-5.4",
      reasoning: "low",
      tools: [],
      skills: [],
      instructions: "x",
    });
    expect(req.skills).toEqual([]);
  });

  test("workers defaults to empty array when omitted", () => {
    const { workers: _omitted, ...withoutWorkers } = sampleAgent;
    const result = AgentSchema.parse(withoutWorkers);
    expect(result.workers).toEqual([]);
  });

  test("workers accepts array of slug-format workerId strings", () => {
    const result = AgentSchema.parse({
      ...sampleAgent,
      workers: ["coder", "researcher"],
    });
    expect(result.workers).toEqual(["coder", "researcher"]);
  });

  test("workers rejects non-slug elements (empty string, uppercase, leading/trailing hyphen)", () => {
    expect(() => AgentSchema.parse({ ...sampleAgent, workers: [""] })).toThrow();
    expect(() => AgentSchema.parse({ ...sampleAgent, workers: ["Coder"] })).toThrow();
    expect(() => AgentSchema.parse({ ...sampleAgent, workers: ["-leading-hyphen"] })).toThrow();
    expect(() => AgentSchema.parse({ ...sampleAgent, workers: ["trailing-hyphen-"] })).toThrow();
  });

  test("SaveAgentRequest accepts workers field", () => {
    const req = SaveAgentRequestSchema.parse({
      id: "x",
      name: "X",
      description: "x",
      model: "gpt-5.4",
      reasoning: "low",
      tools: [],
      workers: ["coder", "researcher"],
      instructions: "x",
    });
    expect(req.workers).toEqual(["coder", "researcher"]);
  });

  test("SaveAgentRequest defaults workers to empty array when omitted", () => {
    const req = SaveAgentRequestSchema.parse({
      id: "x",
      name: "X",
      description: "x",
      model: "gpt-5.4",
      reasoning: "low",
      tools: [],
      instructions: "x",
    });
    expect(req.workers).toEqual([]);
  });

  test("SaveAgentRequest rejects non-slug workers elements (uppercase, leading hyphen)", () => {
    expect(() => SaveAgentRequestSchema.parse({
      id: "x",
      name: "X",
      description: "x",
      model: "gpt-5.4",
      reasoning: "low",
      tools: [],
      workers: ["Invalid-Worker"],
      instructions: "x",
    })).toThrow();
    expect(() => SaveAgentRequestSchema.parse({
      id: "x",
      name: "X",
      description: "x",
      model: "gpt-5.4",
      reasoning: "low",
      tools: [],
      workers: ["-bad"],
      instructions: "x",
    })).toThrow();
  });

  test("SaveAgentRequest rejects removed handoff agent ids", () => {
    expect(() => SaveAgentRequestSchema.parse({
      id: "x",
      name: "X",
      description: "x",
      model: "gpt-5.4",
      reasoning: "low",
      tools: [],
      handoffAgentIds: ["researcher"],
      instructions: "x",
    })).toThrow();
  });

  test("SaveAgentRequest accepts tool preset policy", () => {
    const req = SaveAgentRequestSchema.parse({
      id: "x",
      name: "X",
      description: "x",
      model: "gpt-5.4",
      reasoning: "low",
      toolPreset: "developer",
      toolInclude: [],
      toolExclude: ["browser.click"],
      instructions: "x",
    });
    expect(req.toolPreset).toBe("developer");
    expect(req.toolExclude).toEqual(["browser.click"]);
  });

  test("AgentToolNameSchema accepts configured string ids", () => {
    expect(AgentToolNameSchema.parse("read")).toBe("read");
    expect(AgentToolNameSchema.parse("mcp.docs.search")).toBe("mcp.docs.search");
  });

  test("AgentToolNameSchema rejects blank ids", () => {
    expect(() => AgentToolNameSchema.parse("")).toThrow();
    expect(() => AgentToolNameSchema.parse("   ")).toThrow();
  });

  test("AgentListResponse parses agent collections", () => {
    expect(AgentListResponseSchema.parse({ items: [sampleAgent] }).items[0]?.id).toBe(sampleAgent.id);
    expect(() => AgentListResponseSchema.parse({ items: [], total: 0 })).toThrow();
  });

  test("Agent core file schemas parse list/read/write payloads", () => {
    const file = AgentCoreFileSchema.parse({
      name: "SOUL.md",
      path: "/tmp/agent-core/SOUL.md",
      missing: false,
      size: 12,
      updatedAtMs: 1,
      content: "# Soul\n",
    });

    expect(AgentCoreFilesResponseSchema.parse({
      agentId: "local-work-agent",
      rootPath: "/tmp/agent",
      corePath: "/tmp/agent/agent-core",
      files: [file],
    }).files[0]?.name).toBe("SOUL.md");
    expect(AgentCoreFileResponseSchema.parse({
      agentId: "local-work-agent",
      rootPath: "/tmp/agent",
      corePath: "/tmp/agent/agent-core",
      file,
    }).file.content).toBe("# Soul\n");
    expect(PutAgentCoreFileRequestSchema.parse({ content: "# Tools\n" }).content).toBe("# Tools\n");
  });

  test("Agent core file schemas reject extra fields and invalid content", () => {
    expect(() => AgentCoreFileSchema.parse({ name: "SOUL.md", path: "/tmp/SOUL.md", missing: false, extra: true })).toThrow();
    expect(() => PutAgentCoreFileRequestSchema.parse({ content: 1 })).toThrow();
  });
});

/** Minimal SaveAgentRequest payload reused across source tests. */
const minimalSaveReq = {
  id: "x",
  name: "X",
  description: "x",
  model: "gpt-5.4",
  reasoning: "low" as const,
  tools: [] as string[],
  instructions: "x",
};

describe("AgentCreateSourceSchema and SaveAgentRequest source field", () => {
  // AgentCreateSourceSchema must be a named export — this test fails if the
  // export is absent (RED gate).
  test("AgentCreateSourceSchema is exported and accepts a valid packId", () => {
    const AgentCreateSourceSchema = (agentModule as Record<string, unknown>)["AgentCreateSourceSchema"] as { parse: (v: unknown) => { packId: string } } | undefined;
    expect(AgentCreateSourceSchema).toBeDefined();
    const result = AgentCreateSourceSchema!.parse({ packId: "vulture-work" });
    expect(result.packId).toBe("vulture-work");
  });

  // source field must be accepted by SaveAgentRequestSchema — fails until
  // `.strict()` schema is updated to include the source field.
  test("SaveAgentRequest accepts optional source.packId", () => {
    const req = SaveAgentRequestSchema.parse({
      ...minimalSaveReq,
      source: { packId: "vulture-work" },
    });
    expect((req as Record<string, unknown> & { source?: { packId: string } }).source?.packId).toBe("vulture-work");
  });

  test("SaveAgentRequest backward-compat: omitting source leaves it undefined", () => {
    const req = SaveAgentRequestSchema.parse(minimalSaveReq);
    expect((req as Record<string, unknown> & { source?: unknown }).source).toBeUndefined();
  });

  // source nested .strict() — unknown keys inside source must throw.
  test("source rejects unknown keys (inner .strict())", () => {
    // After implementation: source must be a .strict() object, so unknown keys throw.
    // Before implementation: source key is itself rejected by the outer .strict(),
    // which also throws — so this test passes in both states.
    expect(() =>
      SaveAgentRequestSchema.parse({
        ...minimalSaveReq,
        source: { packId: "x", foo: "bar" },
      }),
    ).toThrow();
  });

  test("source rejects empty packId (min(1))", () => {
    // After implementation: inner min(1) validation rejects "".
    // Before implementation: source key is rejected by outer .strict(), also throws.
    expect(() =>
      SaveAgentRequestSchema.parse({
        ...minimalSaveReq,
        source: { packId: "" },
      }),
    ).toThrow();
  });
});

describe("AgentSchema tone/author/version", () => {
  it("AgentToneSchema accepts the 4 design tones", () => {
    for (const t of ["rigorous", "neutral", "direct", "warm"] as const) {
      expect(AgentToneSchema.parse(t)).toBe(t);
    }
    expect(AgentToneSchema.safeParse("snarky").success).toBe(false);
  });

  it("AgentSchema parses with optional tone/author/version and stays back-compat without them", () => {
    const base = {
      id: "a1", name: "X", description: "", model: "m", reasoning: "low",
      tools: [], toolPreset: "p", toolInclude: [], toolExclude: [],
      workers: [], workspace: {
        id: "w", name: "w", path: "/tmp",
        createdAt: "2026-05-17T00:00:00.000Z",
        updatedAt: "2026-05-17T00:00:00.000Z",
      },
      instructions: "i", createdAt: "2026-05-17T00:00:00.000Z",
      updatedAt: "2026-05-17T00:00:00.000Z",
    };
    expect(AgentSchema.parse(base)).toMatchObject({ id: "a1" }); // no new fields → ok
    const withMeta = AgentSchema.parse({
      ...base, tone: "rigorous", author: "lin@vulture.dev", version: "v1.4",
    });
    expect(withMeta.tone).toBe("rigorous");
    expect(withMeta.author).toBe("lin@vulture.dev");
    expect(withMeta.version).toBe("v1.4");
  });

  it("SaveAgentRequestSchema (.strict) accepts tone/author/version", () => {
    const req = {
      id: "a1", name: "X", description: "d", model: "m", reasoning: "low",
      instructions: "i", tone: "warm", author: "lin@vulture.dev", version: "v2.0",
    };
    const parsed = SaveAgentRequestSchema.parse(req);
    expect(parsed.tone).toBe("warm");
    expect(parsed.author).toBe("lin@vulture.dev");
    expect(parsed.version).toBe("v2.0");
  });
});

/**
 * R8 tool-scope contract lock (Plan 18-04 Task 1).
 *
 * The protocol already carries `toolPreset/toolInclude/toolExclude` on both
 * `AgentSchema` (echo) and `SaveAgentRequestSchema` (.strict() request). These
 * regression cases prove the strict save schema accepts the three fields,
 * tolerates their omission, still rejects unknown keys, and that the echo
 * schema round-trips them — so Plan 05's editor and Plan 02's runtime build on
 * a verified contract. This is a confirm-not-regress lock; it does not change
 * agent.ts.
 */
describe("R8 tool-scope contract (toolPreset/toolInclude/toolExclude)", () => {
  /** Minimal SaveAgentRequest payload satisfying every required field. */
  const minimalSave = {
    id: "scoped-agent",
    name: "Scoped Agent",
    description: "d",
    model: "gpt-5.4",
    reasoning: "low" as const,
    instructions: "i",
  };

  it("SaveAgentRequestSchema (.strict) accepts all three tool-scope fields", () => {
    const parsed = SaveAgentRequestSchema.parse({
      ...minimalSave,
      toolPreset: "readonly",
      toolInclude: ["write_file"],
      toolExclude: ["run_command"],
    });
    expect(parsed.toolPreset).toBe("readonly");
    expect(parsed.toolInclude).toEqual(["write_file"]);
    expect(parsed.toolExclude).toEqual(["run_command"]);
  });

  it("SaveAgentRequestSchema parses when all three tool-scope fields are omitted (.optional)", () => {
    const parsed = SaveAgentRequestSchema.parse(minimalSave);
    expect(parsed.toolPreset).toBeUndefined();
    expect(parsed.toolInclude).toBeUndefined();
    expect(parsed.toolExclude).toBeUndefined();
  });

  it("SaveAgentRequestSchema (.strict) still rejects an unknown key alongside tool-scope fields", () => {
    expect(() =>
      SaveAgentRequestSchema.parse({
        ...minimalSave,
        toolPreset: "readonly",
        bogusField: 1,
      }),
    ).toThrow();
  });

  it("SaveAgentRequestSchema rejects blank toolPreset and blank tool names", () => {
    expect(() =>
      SaveAgentRequestSchema.parse({ ...minimalSave, toolPreset: "   " }),
    ).toThrow();
    expect(() =>
      SaveAgentRequestSchema.parse({ ...minimalSave, toolInclude: [""] }),
    ).toThrow();
    expect(() =>
      SaveAgentRequestSchema.parse({ ...minimalSave, toolExclude: ["   "] }),
    ).toThrow();
  });

  it("AgentSchema echoes toolPreset/toolInclude/toolExclude", () => {
    const parsed = AgentSchema.parse({
      ...sampleAgent,
      toolPreset: "readonly",
      toolInclude: ["write_file"],
      toolExclude: ["run_command"],
    });
    expect(parsed.toolPreset).toBe("readonly");
    expect(parsed.toolInclude).toEqual(["write_file"]);
    expect(parsed.toolExclude).toEqual(["run_command"]);
  });
});
