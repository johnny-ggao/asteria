import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, test } from "bun:test";
import { extractPinnedSkillFromEvents } from "../runtime/partsToTurnProps";
import { useActiveSkillPin } from "../runtime/useActiveSkillPin";
import type { RunEvent } from "../runtime/normalizeRunEvents";

function ev(partial: Record<string, unknown>): RunEvent {
  return {
    runId: "r1",
    seq: 0,
    createdAt: "2026-05-23T00:00:00Z",
    ...partial,
  } as RunEvent;
}

describe("extractPinnedSkillFromEvents", () => {
  test("returns undefined when no active_changed events", () => {
    expect(extractPinnedSkillFromEvents([])).toBeUndefined();
  });

  test("engaged sets skill name", () => {
    expect(
      extractPinnedSkillFromEvents([
        ev({
          type: "workflow.skill.active_changed",
          payload: {
            conversationId: "c1",
            skillName: "read_pdf",
            action: "engaged",
          },
        }),
      ]),
    ).toBe("read_pdf");
  });

  test("cleared nulls pin", () => {
    expect(
      extractPinnedSkillFromEvents([
        ev({
          type: "workflow.skill.active_changed",
          payload: {
            conversationId: "c1",
            skillName: "read_pdf",
            action: "engaged",
          },
        }),
        ev({
          type: "workflow.skill.active_changed",
          payload: {
            conversationId: "c1",
            skillName: null,
            action: "cleared",
          },
        }),
      ]),
    ).toBeNull();
  });
});

describe("useActiveSkillPin", () => {
  test("loads pin from GET active-skill", async () => {
    const client = {
      get: async (path: string) => {
        if (path === "/v1/conversations/c1/active-skill") {
          return { skillName: "allowed-skill" };
        }
        return {};
      },
      post: async () => ({}),
      postForm: async () => ({}),
      put: async () => ({}),
      patch: async () => ({}),
      delete: async () => {},
      base: "http://127.0.0.1:9000",
      token: "t",
    } as const;

    const { result } = renderHook(() =>
      useActiveSkillPin({
        apiClient: client as never,
        conversationId: "c1",
        runEvents: [],
        enabled: true,
      }),
    );

    await waitFor(() => {
      expect(result.current.pinnedSkill).toBe("allowed-skill");
    });
  });

  test("clearPin POSTs skillName null", async () => {
    const posts: unknown[] = [];
    const client = {
      get: async () => ({ skillName: "foo" }),
      post: async (_path: string, body: unknown) => {
        posts.push(body);
        return { skillName: null };
      },
      postForm: async () => ({}),
      put: async () => ({}),
      patch: async () => ({}),
      delete: async () => {},
      base: "http://127.0.0.1:9000",
      token: "t",
    } as const;

    const { result } = renderHook(() =>
      useActiveSkillPin({
        apiClient: client as never,
        conversationId: "c1",
        runEvents: [],
        enabled: true,
      }),
    );

    await waitFor(() => {
      expect(result.current.pinnedSkill).toBe("foo");
    });

    await act(async () => {
      await result.current.clearPin();
    });
    expect(posts).toEqual([{ skillName: null }]);
    await waitFor(() => {
      expect(result.current.pinnedSkill).toBeNull();
    });
  });

  test("SSE active_changed overrides GET pin", async () => {
    const client = {
      get: async () => ({ skillName: "old-skill" }),
      post: async () => ({}),
      postForm: async () => ({}),
      put: async () => ({}),
      patch: async () => ({}),
      delete: async () => {},
      base: "http://127.0.0.1:9000",
      token: "t",
    } as const;

    const { result, rerender } = renderHook(
      ({ events }: { events: RunEvent[] }) =>
        useActiveSkillPin({
          apiClient: client as never,
          conversationId: "c1",
          runEvents: events,
          enabled: true,
        }),
      { initialProps: { events: [] as RunEvent[] } },
    );

    await waitFor(() => {
      expect(result.current.pinnedSkill).toBe("old-skill");
    });

    rerender({
      events: [
        ev({
          type: "workflow.skill.active_changed",
          payload: {
            conversationId: "c1",
            skillName: "new-skill",
            action: "engaged",
          },
        }),
      ],
    });

    expect(result.current.pinnedSkill).toBe("new-skill");
  });
});
