/**
 * EditorModalReadPath — OQ-6 READ path TDD.
 *  (i)  agentId + apiClient → identity/tools/skills 用真实 /v1/agents/:id 数据
 *  (ii) 无 apiClient → DEMO 回退（不回归既有 EditorModal demo 行为）
 *  (iii) 无 agentId（新建语义）→ DEMO 回退
 *  (iv) 顶栏「保存」disabled（OQ-6 写门未开，C2）
 *  Fragment 渲染（无 portal）—— S5-fix-2 不回归。
 */
import { fireEvent, render, waitFor } from "@testing-library/react";
import { test, expect } from "bun:test";
import { RuntimeContext } from "../../runtime/runtimeContext";
import { EditorModal } from "../agents/EditorModal";

const REAL_AGENT = {
  id: "coder",
  name: "Codebase Surgeon",
  description: "读代码库、写补丁、跑回归。",
  model: "claude-sonnet-4-5",
  reasoning: "medium",
  tools: ["read_file", "write_file", "run_shell"],
  toolPreset: "default",
  toolInclude: [],
  toolExclude: [],
  skills: ["read_pdf", "export_pptx"],
  workers: [],
  workspace: { id: "w1", name: "default", path: "/tmp" },
  instructions: "你是 Codebase Surgeon。先读再写。",
  avatar: "teal",
  tone: "direct",
  author: "lin@vulture.dev",
  version: "v2.0",
  createdAt: "2026-05-19T00:00:00Z",
  updatedAt: "2026-05-19T00:00:00Z",
};

function clientReturning(agent: unknown) {
  return {
    get: async (p: string) => {
      if (p === `/v1/agents/coder`) {return agent;}
      if (p === `/v1/agents/coder/files`)
        {return { agentId: "coder", rootPath: "/r", corePath: "/r/.v", files: [] };}
      return {};
    },
    post: async () => ({}), postForm: async () => ({}),
    put: async () => ({}), patch: async () => ({}), delete: async () => {},
    base: "http://127.0.0.1:9000", token: "t",
  } as any;
}
const rt = (apiClient: any) => ({
  apiClient, profile: null, agents: [], bootstrapped: true, error: null,
});
function Content({ children }: { children: React.ReactNode }) {
  return <div data-testid="content" className="content" style={{ position: "relative", width: 1060, height: 800 }}>{children}</div>;
}

test("identity tab shows real agent name/intro/tone from /v1/agents/:id", async () => {
  const { getByTestId } = render(
    <RuntimeContext.Provider value={rt(clientReturning(REAL_AGENT))}>
      <Content><EditorModal onNav={() => {}} agentId="coder" /></Content>
    </RuntimeContext.Provider>,
  );
  const content = getByTestId("content");
  await waitFor(() => {
    const crumb = content.querySelector(".ed2-crumb")?.textContent ?? "";
    expect(crumb).toContain("Codebase Surgeon");
  }, { timeout: 3000 });
  const nameInput = content.querySelector(".form-row input") as HTMLInputElement;
  expect(nameInput.value).toBe("Codebase Surgeon");
});

test("no apiClient → DEMO fallback (研发协作员), content fallback host preserved", () => {
  const { getByTestId } = render(
    <Content><EditorModal onNav={() => {}} agentId="coder" /></Content>,
  );
  const content = getByTestId("content");
  expect(content.querySelector(".ed2-modal")).toBeTruthy();
  const crumb = content.querySelector(".ed2-crumb")?.textContent ?? "";
  expect(crumb).toContain("研发协作员");
});

test("no agentId (new-agent semantics) → empty defaults (new-agent blank pattern)", () => {
  const { getByTestId } = render(
    <RuntimeContext.Provider value={rt(clientReturning(REAL_AGENT))}>
      <Content><EditorModal onNav={() => {}} agentId={null} /></Content>
    </RuntimeContext.Provider>,
  );
  const content = getByTestId("content");
  const crumb = content.querySelector(".ed2-crumb")?.textContent ?? "";
  expect(crumb).toContain("新建智能体");

  const inputs = Array.from(content.querySelectorAll("input"));
  const nameInput = inputs.find((i) => i.placeholder.includes("名字")) as HTMLInputElement;
  expect(nameInput?.value).toBe("");
  expect(inputs.some((i) => i.placeholder.includes("简介"))).toBe(false);

  const personaTextarea = content.querySelector("textarea") as HTMLTextAreaElement;
  expect(personaTextarea?.value).toBe("");
});

test("files tab lists real core files from /v1/agents/:id/files (b2)", async () => {
  const client = {
    get: async (p: string) => {
      if (p === "/v1/agents/coder") {return REAL_AGENT;}
      if (p === "/v1/agents/coder/files")
        {return {
          agentId: "coder", rootPath: "/r", corePath: "/r/.v",
          files: [
            { name: "IDENTITY.md", path: "/r/.v/IDENTITY.md", missing: false, size: 1024 },
            { name: "USER.md", path: "/r/.v/USER.md", missing: false, size: 256 },
          ],
        };}
      if (p === "/v1/agents/coder/files/USER.md")
        {return {
          agentId: "coder", rootPath: "/r", corePath: "/r/.v",
          file: { name: "USER.md", path: "/r/.v/USER.md", missing: false, size: 0, content: "" },
        };}
      return {};
    },
    post: async () => ({}), postForm: async () => ({}),
    put: async () => ({}), patch: async () => ({}), delete: async () => {},
    base: "http://127.0.0.1:9000", token: "t",
  } as any;
  const { getByTestId } = render(
    <RuntimeContext.Provider value={rt(client)}>
      <Content><EditorModal onNav={() => {}} agentId="coder" /></Content>
    </RuntimeContext.Provider>,
  );
  const content = getByTestId("content");
  // Wait for real agent data to load first
  await waitFor(() => expect(content.querySelector(".ed2-crumb")?.textContent).toContain("Codebase Surgeon"));
  // Switch to files tab
  const filesNav = Array.from(content.querySelectorAll(".ed2-nav-item"))
    .find((n) => n.textContent?.includes("核心文件")) as HTMLElement;
  filesNav.click();
  await waitFor(() => {
    const names = Array.from(content.querySelectorAll(".ed-file-name")).map((e) => e.textContent);
    expect(names.some((n) => n?.includes("IDENTITY.md"))).toBe(true);
    expect(names.some((n) => n?.includes("USER.md"))).toBe(true);
  }, { timeout: 3000 });
});

test("USER.md note and background stay empty after save and reopen", async () => {
  let userMd = `# USER PROFILE

- **Name**: Lin
- **Language**: 中文
- **Note**: old note

## BACKGROUND
old background`;
  const client = {
    get: async (p: string) => {
      if (p === "/v1/agents/coder") {return REAL_AGENT;}
      if (p === "/v1/agents/coder/files") {
        return {
          agentId: "coder", rootPath: "/r", corePath: "/r/.v",
          files: [{ name: "USER.md", path: "/r/.v/USER.md", missing: false, size: userMd.length }],
        };
      }
      if (p === "/v1/agents/coder/files/USER.md") {
        return {
          agentId: "coder", rootPath: "/r", corePath: "/r/.v",
          file: { name: "USER.md", path: "/r/.v/USER.md", missing: false, size: userMd.length, content: userMd },
        };
      }
      return {};
    },
    put: async (_p: string, body: { content: string }) => {
      userMd = body.content;
      return {
        agentId: "coder", rootPath: "/r", corePath: "/r/.v",
        file: { name: "USER.md", path: "/r/.v/USER.md", missing: false, size: userMd.length, content: userMd },
      };
    },
    post: async () => ({}), postForm: async () => ({}), patch: async () => ({}), delete: async () => {},
    base: "http://127.0.0.1:9000", token: "t",
  } as any;

  const view = render(
    <RuntimeContext.Provider value={rt(client)}>
      <Content><EditorModal onNav={() => {}} agentId="coder" /></Content>
    </RuntimeContext.Provider>,
  );
  const content = view.getByTestId("content");
  fireEvent.click(Array.from(content.querySelectorAll(".ed2-nav-item"))
    .find((n) => n.textContent?.includes("核心文件")) as HTMLElement);

  await waitFor(() => {
    expect((content.querySelector("input[placeholder*='全栈']") as HTMLInputElement)?.value).toBe("old note");
  });
  fireEvent.change(content.querySelector("input[placeholder*='全栈']") as HTMLInputElement, {
    target: { value: "" },
  });
  fireEvent.change(content.querySelector("textarea[placeholder*='我在做']") as HTMLTextAreaElement, {
    target: { value: "" },
  });
  fireEvent.click(Array.from(content.querySelectorAll("button"))
    .find((button) => button.textContent?.trim() === "保存用户信息") as HTMLButtonElement);

  await waitFor(() => {
    expect(userMd).toContain("- **Note**: \n");
    expect(userMd.endsWith("## BACKGROUND\n")).toBe(true);
  });

  view.unmount();
  const reopened = render(
    <RuntimeContext.Provider value={rt(client)}>
      <Content><EditorModal onNav={() => {}} agentId="coder" /></Content>
    </RuntimeContext.Provider>,
  );
  const reopenedContent = reopened.getByTestId("content");
  fireEvent.click(Array.from(reopenedContent.querySelectorAll(".ed2-nav-item"))
    .find((n) => n.textContent?.includes("核心文件")) as HTMLElement);

  await waitFor(() => {
    expect((reopenedContent.querySelector("input[placeholder*='全栈']") as HTMLInputElement)?.value).toBe("");
    expect((reopenedContent.querySelector("textarea[placeholder*='我在做']") as HTMLTextAreaElement)?.value).toBe("");
  });
});

test("save button enabled (OQ-6 write gate open, C2)", async () => {
  const { getByTestId } = render(
    <RuntimeContext.Provider value={rt(clientReturning(REAL_AGENT))}>
      <Content><EditorModal onNav={() => {}} agentId="coder" /></Content>
    </RuntimeContext.Provider>,
  );
  const content = getByTestId("content");
  await waitFor(() => {
    const save = Array.from(content.querySelectorAll(".ed2-bar .btn"))
      .find((b) => b.textContent?.trim() === "保存") as HTMLButtonElement;
    expect(save?.disabled).toBeFalsy();
  });
});
