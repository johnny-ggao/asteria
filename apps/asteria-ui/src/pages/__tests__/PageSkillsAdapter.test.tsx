/**
 * PageSkills adapter honest-trim tests (OQ-3 / Task B-3).
 *
 * RED assertions:
 *  1. liveItemToEntry does NOT blanket-set cat to "doc" — no fake category
 *  2. Under live data, the rendered source-tab labels must come from real SkillSourceSchema
 *     (builtin/profile/workspace/agent-core), NOT from the 5 fake design categories
 *     (文档/设计/开发/多媒体/数据).
 *  3. Per-row "cat" slot shows honest scope label (内置/私有/团队/智能体), NOT "doc".
 */
import { render, waitFor } from "@testing-library/react";
import { PageSkills } from "../PageSkills";
import { RuntimeContext } from "../../runtime/runtimeContext";

// ---- helpers ----

function makeMockClient(items: object[]) {
  return {
    get: async (p: string) => {
      if (p === "/v1/skills") {return { items };}
      return {};
    },
    post: async () => ({}),
    postForm: async () => ({}),
    put: async () => ({}),
    patch: async () => ({}),
    delete: async () => {},
    base: "http://127.0.0.1:9000",
    token: "test-token",
  } as any;
}

function renderWithLiveSkills(items: object[]) {
  return render(
    <RuntimeContext.Provider
      value={{
        apiClient: makeMockClient(items),
        profile: null,
        agents: [],
        bootstrapped: true,
        error: null,
      }}
    >
      <PageSkills onNav={() => {}} />
    </RuntimeContext.Provider>,
  );
}

// Fake-design tab labels that should NOT appear under live data
const FAKE_CAT_LABELS = ["文档", "设计", "开发", "多媒体", "数据"];

// ---- tests ----

describe("PageSkills adapter honest trim (OQ-3)", () => {
  test("live mapping: skill-row-cat slot shows honest source scope label, NOT 'doc'", async () => {
    const { container } = renderWithLiveSkills([
      {
        name: "my_skill",
        description: "some desc",
        source: "builtin",
        filePath: "/skills/my_skill",
        baseDir: "/skills",
        modelInvocationEnabled: true,
        userInvocable: true,
      },
    ]);

    await waitFor(() => {
      const names = Array.from(container.querySelectorAll(".skill-row-name")).map(
        (el) => el.textContent ?? "",
      );
      expect(names.some((n) => n.includes("my_skill"))).toBe(true);
    });

    // The .skill-row-cat element must NOT read "doc" — it should show scope
    const catEls = Array.from(container.querySelectorAll(".skill-row-cat"));
    expect(catEls.length).toBeGreaterThan(0);
    for (const el of catEls) {
      expect(el.textContent).not.toBe("doc");
    }
  });

  test("live mapping: source=builtin renders scope label '内置' in row", async () => {
    const { container } = renderWithLiveSkills([
      {
        name: "builtin_skill",
        description: "desc",
        source: "builtin",
        filePath: "/x",
        baseDir: "/x",
        modelInvocationEnabled: true,
        userInvocable: true,
      },
    ]);

    await waitFor(() => {
      const names = Array.from(container.querySelectorAll(".skill-row-name")).map(
        (el) => el.textContent ?? "",
      );
      expect(names.some((n) => n.includes("builtin_skill"))).toBe(true);
    });

    const catEls = Array.from(container.querySelectorAll(".skill-row-cat"));
    expect(catEls.some((el) => el.textContent === "内置")).toBe(true);
  });

  test("live mapping: source=workspace renders scope label '团队' in row", async () => {
    const { container } = renderWithLiveSkills([
      {
        name: "ws_skill",
        description: "desc",
        source: "workspace",
        filePath: "/x",
        baseDir: "/x",
        modelInvocationEnabled: true,
        userInvocable: true,
      },
    ]);

    await waitFor(() => {
      const names = Array.from(container.querySelectorAll(".skill-row-name")).map(
        (el) => el.textContent ?? "",
      );
      expect(names.some((n) => n.includes("ws_skill"))).toBe(true);
    });

    const catEls = Array.from(container.querySelectorAll(".skill-row-cat"));
    expect(catEls.some((el) => el.textContent === "团队")).toBe(true);
  });

  test("live data: rendered tab list does NOT contain fake design category tabs", async () => {
    const { container } = renderWithLiveSkills([
      {
        name: "any_skill",
        description: "desc",
        source: "profile",
        filePath: "/x",
        baseDir: "/x",
        modelInvocationEnabled: true,
        userInvocable: true,
      },
    ]);

    await waitFor(() => {
      const names = Array.from(container.querySelectorAll(".skill-row-name")).map(
        (el) => el.textContent ?? "",
      );
      expect(names.some((n) => n.includes("any_skill"))).toBe(true);
    });

    const tabTexts = Array.from(container.querySelectorAll(".conn-tab")).map(
      (t) => t.textContent ?? "",
    );

    for (const fakeLabel of FAKE_CAT_LABELS) {
      const hasFakeTab = tabTexts.some((t) => t.includes(fakeLabel));
      expect(hasFakeTab).toBe(false);
    }
  });

  test("live data: '全部' tab always present and shows all items", async () => {
    const { container } = renderWithLiveSkills([
      {
        name: "skill_a",
        description: "desc a",
        source: "builtin",
        filePath: "/x",
        baseDir: "/x",
        modelInvocationEnabled: true,
        userInvocable: true,
      },
      {
        name: "skill_b",
        description: "desc b",
        source: "workspace",
        filePath: "/y",
        baseDir: "/y",
        modelInvocationEnabled: true,
        userInvocable: true,
      },
    ]);

    await waitFor(() => {
      const rows = container.querySelectorAll(".skill-row");
      expect(rows.length).toBe(2);
    });

    const tabs = Array.from(container.querySelectorAll(".conn-tab"));
    const allTab = tabs.find((t) => t.textContent?.includes("全部"));
    expect(allTab).toBeTruthy();
  });

  test("live data: mixed sources — each row shows its honest scope, not blanket 'doc'", async () => {
    const { container } = renderWithLiveSkills([
      {
        name: "b_skill",
        description: "desc",
        source: "builtin",
        filePath: "/x",
        baseDir: "/x",
        modelInvocationEnabled: true,
        userInvocable: true,
      },
      {
        name: "p_skill",
        description: "desc",
        source: "profile",
        filePath: "/y",
        baseDir: "/y",
        modelInvocationEnabled: true,
        userInvocable: true,
      },
      {
        name: "ac_skill",
        description: "desc",
        source: "agent-core",
        filePath: "/z",
        baseDir: "/z",
        modelInvocationEnabled: true,
        userInvocable: true,
      },
    ]);

    await waitFor(() => {
      const rows = container.querySelectorAll(".skill-row");
      expect(rows.length).toBe(3);
    });

    const catTexts = Array.from(container.querySelectorAll(".skill-row-cat")).map(
      (el) => el.textContent ?? "",
    );

    // Should have honset scope labels
    expect(catTexts).toContain("内置");
    expect(catTexts).toContain("私有");
    expect(catTexts).toContain("智能体");
    // Must NOT contain the blanket fake "doc"
    expect(catTexts.every((t) => t !== "doc")).toBe(true);
  });
});
