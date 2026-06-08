/**
 * PageSkills runtime wiring tests.
 * Asserts that when an ApiClient is provided via RuntimeContext,
 * the page fetches from /v1/skills and renders real data.
 * Skills page is upload-only (no create-skill UI).
 */
import { render, waitFor } from "@testing-library/react";
import { PageSkills } from "../PageSkills";
import { RuntimeContext } from "../../runtime/runtimeContext";

test("PageSkills shows demo data when no apiClient", () => {
  const { container } = render(<PageSkills onNav={() => {}} />);
  expect(container.querySelector(".skill-list")).toBeTruthy();
  expect(container.querySelector(".skill-row")).toBeTruthy();
});

test("PageSkills fetches skills from /v1/skills when apiClient available", async () => {
  const runtimeSkills = [
    {
      name: "runtime_fetch_skill",
      description: "A skill fetched from the real API",
      source: "builtin",
      filePath: "/skills/runtime_fetch_skill",
      baseDir: "/skills",
      modelInvocationEnabled: true,
      userInvocable: true,
    },
  ];

  const mockApiClient = {
    get: async (p: string) => {
      if (p === "/v1/skills") {return { items: runtimeSkills };}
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

  const { container } = render(
    <RuntimeContext.Provider value={{
      apiClient: mockApiClient,
      profile: null,
      agents: [],
      bootstrapped: true,
      error: null,
    }}>
      <PageSkills onNav={() => {}} />
    </RuntimeContext.Provider>
  );

  await waitFor(() => {
    const names = Array.from(container.querySelectorAll(".skill-row-name"))
      .map((el) => el.textContent ?? "");
    expect(names.some((n) => n.includes("runtime_fetch_skill"))).toBe(true);
  }, { timeout: 3000 });
});

test("PageSkills has no create-skill button even with live data", async () => {
  const mockApiClient = {
    get: async (p: string) => {
      if (p === "/v1/skills") {return { items: [] };}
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

  const { container } = render(
    <RuntimeContext.Provider value={{
      apiClient: mockApiClient,
      profile: null,
      agents: [],
      bootstrapped: true,
      error: null,
    }}>
      <PageSkills onNav={() => {}} />
    </RuntimeContext.Provider>
  );

  const btns = Array.from(container.querySelectorAll("button"));
  const createBtn = btns.find(
    (b) => b.textContent?.includes("创建技能") || b.textContent?.includes("新建技能"),
  );
  expect(createBtn).toBeUndefined();
});

test("PageSkills falls back to demo data when apiClient fetch fails", () => {
  const failingClient = {
    get: async () => { throw new Error("network error"); },
    post: async () => ({}),
    postForm: async () => ({}),
    put: async () => ({}),
    patch: async () => ({}),
    delete: async () => {},
    base: "http://127.0.0.1:9000",
    token: "test-token",
  } as any;

  const { container } = render(
    <RuntimeContext.Provider value={{
      apiClient: failingClient,
      profile: null,
      agents: [],
      bootstrapped: true,
      error: null,
    }}>
      <PageSkills onNav={() => {}} />
    </RuntimeContext.Provider>
  );

  // Structure must remain
  expect(container.querySelector(".skill-list")).toBeTruthy();
});
