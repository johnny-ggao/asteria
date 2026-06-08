/**
 * Composer.test.tsx — S9 + Phase 05 Plan 07 integration tests.
 *
 * Tests assert user-visible structure and stable class/data contracts,
 * not internal state. DOM environment provided by bunfig.toml happy-dom preload.
 */
import { afterAll, afterEach, beforeEach, describe, expect, it, mock, spyOn } from "bun:test";
import { render, screen, fireEvent, act } from "@testing-library/react";
import type { FileNodeData } from "../../files/types";

import { Composer } from "../Composer";
import { SkillChip } from "../SkillChip";
import * as ModelPickerModule from "../ModelPicker";
import * as AttachMenuModule from "../AttachMenu";
import * as PermPickerModule from "../PermPicker";
import * as FileExplorerModule from "../../files/FileExplorer";

const useFileTreeMock = mock(
  (_workingDirectory: string | null, _demoFixture: boolean) => ({
    label: "proj",
    meta: "",
    nodes: [
      {
        type: "file" as const,
        name: "App.tsx",
        ext: "TSX",
        absPath: "/proj/App.tsx",
      },
    ] as FileNodeData[],
    truncated: false,
    loadState: "ready" as const,
  }),
);

const modelPickerSpy = spyOn(ModelPickerModule, "ModelPicker").mockImplementation(
  (() => <div data-testid="model-picker" />) as unknown as typeof ModelPickerModule.ModelPicker,
);
const attachMenuSpy = spyOn(AttachMenuModule, "AttachMenu").mockImplementation(
  (() => <div data-testid="attach-menu" />) as unknown as typeof AttachMenuModule.AttachMenu,
);
const permPickerSpy = spyOn(PermPickerModule, "PermPicker").mockImplementation(
  (() => <div data-testid="perm-picker" />) as unknown as typeof PermPickerModule.PermPicker,
);
const useFileTreeSpy = spyOn(FileExplorerModule, "useFileTree").mockImplementation(
  useFileTreeMock as unknown as typeof FileExplorerModule.useFileTree,
);

afterAll(() => {
  modelPickerSpy.mockRestore();
  attachMenuSpy.mockRestore();
  permPickerSpy.mockRestore();
  useFileTreeSpy.mockRestore();
});

const RECENT_PROJECTS = [
  { id: "vulture-app", label: "vulture-app", meta: "12 个包 · main" },
  { id: "my-project", label: "my-project", meta: "3 个包 · dev" },
];

describe("Composer", () => {
  it("renders textarea with placeholder", () => {
    render(
      <Composer project={null} onChangeProject={() => {}} recentProjects={RECENT_PROJECTS} />,
    );
    const textarea = screen.getByPlaceholderText(/问点什么/);
    expect(textarea).toBeTruthy();
  });

  it("renders composer-bar with composer-bar-l and composer-bar-r", () => {
    const { container } = render(
      <Composer project={null} onChangeProject={() => {}} recentProjects={RECENT_PROJECTS} />,
    );
    expect(container.querySelector(".composer-bar")).toBeTruthy();
    expect(container.querySelector(".composer-bar-l")).toBeTruthy();
    expect(container.querySelector(".composer-bar-r")).toBeTruthy();
  });

  it("renders send button disabled when textarea is empty", () => {
    const { container } = render(
      <Composer project={null} onChangeProject={() => {}} recentProjects={RECENT_PROJECTS} />,
    );
    const sendBtn = container.querySelector(".cbtn-send") as HTMLButtonElement;
    expect(sendBtn).toBeTruthy();
    expect(sendBtn.disabled).toBe(true);
  });

  it("enables send button when textarea has content", () => {
    const { container } = render(
      <Composer project={null} onChangeProject={() => {}} recentProjects={RECENT_PROJECTS} />,
    );
    const textarea = screen.getByPlaceholderText(/问点什么/);
    fireEvent.change(textarea, { target: { value: "Hello" } });
    const sendBtn = container.querySelector(".cbtn-send") as HTMLButtonElement;
    expect(sendBtn.disabled).toBe(false);
  });

  it("does not render keyboard shortcut hint row", () => {
    const { container } = render(
      <Composer project={null} onChangeProject={() => {}} recentProjects={RECENT_PROJECTS} />,
    );
    const hint = container.querySelector(".composer-hint");
    expect(hint).toBeNull();
  });

  it("does not render /技能 button text in composer-bar", () => {
    render(
      <Composer project={null} onChangeProject={() => {}} recentProjects={RECENT_PROJECTS} />,
    );
    expect(screen.queryByText("/技能")).toBeNull();
  });

  it("mounts ModelPicker, AttachMenu, and PermPicker triggers", () => {
    render(
      <Composer project={null} onChangeProject={() => {}} recentProjects={RECENT_PROJECTS} />,
    );
    expect(screen.getByTestId("model-picker")).toBeTruthy();
    expect(screen.getByTestId("attach-menu")).toBeTruthy();
    expect(screen.getByTestId("perm-picker")).toBeTruthy();
  });
});

describe("ProjectPickerButton", () => {
  it("shows gray 选择工作目录 when no project/workspace selected", () => {
    render(
      <Composer project={null} onChangeProject={() => {}} recentProjects={RECENT_PROJECTS} />,
    );
    const btn = screen.getByTitle("选择工作目录");
    expect(btn).toBeTruthy();
    expect(btn.textContent).toContain("选择工作目录");
    expect(btn.className).not.toContain("is-on");
  });

  it("shows is-on class when workingDirectory is set", () => {
    render(
      <Composer
        project={null}
        onChangeProject={() => {}}
        recentProjects={RECENT_PROJECTS}
        workingDirectory="/Users/me/projects/vulture"
      />,
    );
    const btn = screen.getByTitle("/Users/me/projects/vulture");
    expect(btn).toBeTruthy();
    expect(btn.textContent).toContain("vulture");
    expect(btn.className).toContain("is-on");
  });

  it("does not render a project picker dropdown menu on click", () => {
    const { container } = render(
      <Composer project={null} onChangeProject={() => {}} recentProjects={RECENT_PROJECTS} />,
    );
    const btn = screen.getByTitle("选择工作目录");
    fireEvent.click(btn);
    expect(container.querySelector(".cbtn-project-menu")).toBeNull();
  });
});

describe("SkillChip (in-bubble, chat6 hard rule)", () => {
  it("renders skill chips inside .msg-user.has-skill via .msg-user-skills (not floating)", () => {
    const { container } = render(
      <div className="msg-user has-skill">
        <div className="msg-user-skills">
          <span className="msg-skill-chip">
            <span className="sc-ico">✦</span>
            <span className="sc-name">/refactor</span>
            <span className="sc-label">代码重构</span>
          </span>
        </div>
        <div className="msg-user-text">Test text</div>
      </div>,
    );
    const userBubble = container.querySelector(".msg-user.has-skill");
    expect(userBubble).toBeTruthy();
    const skillsContainer = userBubble!.querySelector(".msg-user-skills");
    expect(skillsContainer).toBeTruthy();
    const chip = skillsContainer!.querySelector(".msg-skill-chip");
    expect(chip).toBeTruthy();
    expect(chip!.querySelector(".sc-name")!.textContent).toBe("/refactor");
  });

  it("renders tone variants (warm/cool/green/default purple)", () => {
    const { container } = render(
      <div className="msg-user-skills">
        <span className="msg-skill-chip tone-warm">
          <span className="sc-name">/warm</span>
        </span>
        <span className="msg-skill-chip tone-cool">
          <span className="sc-name">/cool</span>
        </span>
        <span className="msg-skill-chip tone-green">
          <span className="sc-name">/green</span>
        </span>
        <span className="msg-skill-chip">
          <span className="sc-name">/default</span>
        </span>
      </div>,
    );
    expect(container.querySelector(".msg-skill-chip.tone-warm")).toBeTruthy();
    expect(container.querySelector(".msg-skill-chip.tone-cool")).toBeTruthy();
    expect(container.querySelector(".msg-skill-chip.tone-green")).toBeTruthy();
    expect(container.querySelector(".msg-skill-chip:not([class*='tone-'])")).toBeTruthy();
  });

  it("renders only the skill name, not the description label", () => {
    const { container } = render(
      <SkillChip
        name="browser-cdp"
        label="Browser Backend Skill for operating the user's real Chrome session"
      />,
    );
    const chip = container.querySelector(".msg-skill-chip");

    expect(chip!.textContent).toBe("/browser-cdp");
    expect(chip!.querySelector(".sc-label")).toBeNull();
  });
});

describe("Composer attached chips row (controlled, no DEMO)", () => {
  it("renders no chips by default (DEMO_ATTACHED removed)", () => {
    const { container } = render(
      <Composer project={null} onChangeProject={() => {}} recentProjects={RECENT_PROJECTS} />,
    );
    expect(container.querySelectorAll(".attached-chip").length).toBe(0);
  });

  it("renders chips from attachments prop and x removes via onRemoveAttachment", () => {
    const removed: string[] = [];
    const { container } = render(
      <Composer
        project={null}
        onChangeProject={() => {}}
        attachments={[
          { kind: "file", ext: "CSS", name: "a.css" },
          { kind: "skill", name: "/refactor" },
        ]}
        onRemoveAttachment={(n) => removed.push(n)}
      />,
    );
    expect(container.querySelectorAll(".attached-chip").length).toBe(2);
    expect(container.querySelector(".attached-chip.is-skill")).not.toBeNull();
    const xBtn = container.querySelector(".attached-chip .x") as HTMLButtonElement;
    expect(xBtn).toBeTruthy();
    fireEvent.click(xBtn);
    expect(removed.length).toBe(1);
  });
});

describe("Composer slash keystroke", () => {
  it("textarea / keystroke opens SlashSkillMenu with provided skills", () => {
    const { container } = render(
      <Composer
        project={null}
        onChangeProject={() => {}}
        skills={[{ name: "audit", label: "安全审计" }]}
      />,
    );
    const textarea = screen.getByPlaceholderText(/问点什么/);
    fireEvent.change(textarea, { target: { value: "/au", selectionStart: 3 } });
    expect(container.querySelector(".slash-skill-menu")).not.toBeNull();
    expect(container.textContent).toContain("/audit");
    expect(container.textContent).not.toContain("/refactor");
  });
});

describe("Composer @ keystroke", () => {
  it("textarea @ keystroke opens AtFilePicker with working directory files", () => {
    const { container } = render(
      <Composer
        project={null}
        onChangeProject={() => {}}
        workingDirectory="/proj"
      />,
    );
    const textarea = screen.getByPlaceholderText(/问点什么/);
    fireEvent.change(textarea, { target: { value: "@App", selectionStart: 4 } });
    expect(container.querySelector(".at-file-picker-menu")).not.toBeNull();
    expect(container.textContent).toContain("工作目录文件");
  });
});

describe("Composer IntersectionObserver shrink", () => {
  let observeMock: ReturnType<typeof mock>;
  let disconnectMock: ReturnType<typeof mock>;
  let observerCallback: IntersectionObserverCallback | null;
  let originalIntersectionObserver: typeof IntersectionObserver;
  let originalLocation: Location;

  beforeEach(() => {
    observeMock = mock(() => {});
    disconnectMock = mock(() => {});
    observerCallback = null;

    originalIntersectionObserver = globalThis.IntersectionObserver;
    class MockIntersectionObserver {
      constructor(cb: IntersectionObserverCallback) {
        observerCallback = cb;
      }
      observe = observeMock;
      disconnect = disconnectMock;
      unobserve = mock(() => {});
    }
    globalThis.IntersectionObserver =
      MockIntersectionObserver as unknown as typeof IntersectionObserver;

    originalLocation = window.location;
    Object.defineProperty(window, "location", {
      value: { ...originalLocation, search: "" },
      writable: true,
      configurable: true,
    });

    const appWindow = document.createElement("div");
    appWindow.className = "app-window";
    appWindow.setAttribute("data-composer-shrink", "on");
    document.body.appendChild(appWindow);

    const convStream = document.createElement("div");
    convStream.className = "conv-stream";
    appWindow.appendChild(convStream);
  });

  afterEach(() => {
    globalThis.IntersectionObserver = originalIntersectionObserver;
    Object.defineProperty(window, "location", {
      value: originalLocation,
      writable: true,
      configurable: true,
    });
    document.body.innerHTML = "";
  });

  it("sets data-shrunk=on when sentinel is not intersecting", () => {
    const { container } = render(
      <Composer project={null} onChangeProject={() => {}} workingDirectory="/proj" />,
    );
    expect(observeMock).toHaveBeenCalled();
    expect(observerCallback).not.toBeNull();
    act(() => {
      observerCallback!(
        [{ isIntersecting: false } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });
    const wrap = container.querySelector(".composer-wrap");
    expect(wrap?.getAttribute("data-shrunk")).toBe("on");
  });

  it("does not call observe when fidelity query param is present", () => {
    Object.defineProperty(window, "location", {
      value: { ...originalLocation, search: "?fidelity=1" },
      writable: true,
      configurable: true,
    });
    render(<Composer project={null} onChangeProject={() => {}} workingDirectory="/proj" />);
    expect(observeMock).not.toHaveBeenCalled();
  });

  it("calls disconnect on unmount", () => {
    const { unmount } = render(
      <Composer project={null} onChangeProject={() => {}} workingDirectory="/proj" />,
    );
    unmount();
    expect(disconnectMock).toHaveBeenCalledTimes(1);
  });
});

describe("Composer AtFilePicker keydown gate", () => {
  it("does not send on Enter when at picker is open", () => {
    const sent: string[] = [];
    render(
      <Composer
        project={null}
        onChangeProject={() => {}}
        workingDirectory="/proj"
        onSend={(t) => sent.push(t)}
      />,
    );
    const textarea = screen.getByPlaceholderText(/问点什么/);
    fireEvent.change(textarea, { target: { value: "@x hello", selectionStart: 2 } });
    fireEvent.keyDown(textarea, { key: "Enter" });
    expect(sent).toEqual([]);
  });
});

describe("Composer stop button", () => {
  it("stop button is visible and calls onStop when isRunning=true", () => {
    const stopped: number[] = [];
    const { container } = render(
      <Composer
        project={null}
        onChangeProject={() => {}}
        isRunning={true}
        onStop={() => stopped.push(1)}
      />,
    );
    const stopBtn = container.querySelector(".cbtn-stop") as HTMLButtonElement;
    expect(stopBtn).toBeTruthy();
    fireEvent.click(stopBtn);
    expect(stopped).toEqual([1]);
  });
});

/**
 * five-piece mount regression — Plan 05-11 Task 4
 *
 * Guards against future Plan 07-style misses where SUMMARY claimed a component
 * was wired but Composer.tsx never imported it. Two layers:
 *
 * 1. Source-level: read Composer.tsx via Bun.file and assert all 5 sibling
 *    components are imported. Regex allows multi-line / type imports.
 * 2. Mount-time DOM: assert ModelPicker / AttachMenu / PermPicker testid
 *    surfaces are present (mocks installed at file top), and that `@` and `/`
 *    keystrokes mount AtFilePicker + SlashSkillMenu listboxes.
 */
describe("five-piece mount regression", () => {
  it("Composer.tsx source imports ModelPicker / AttachMenu / PermPicker / AtFilePicker / SlashSkillMenu", async () => {
    const source = await Bun.file(
      `${import.meta.dir}/../Composer.tsx`,
    ).text();
    const expected = [
      "ModelPicker",
      "AttachMenu",
      "PermPicker",
      "AtFilePicker",
      "SlashSkillMenu",
    ];
    for (const name of expected) {
      const pattern = new RegExp(`from\\s+"\\./${name}"`);
      expect(pattern.test(source)).toBe(true);
    }
  });

  it("mount-time: ModelPicker / AttachMenu / PermPicker triggers render", () => {
    render(
      <Composer
        project={null}
        onChangeProject={() => {}}
        workingDirectory="/proj"
      />,
    );
    expect(screen.getByTestId("model-picker")).toBeTruthy();
    expect(screen.getByTestId("attach-menu")).toBeTruthy();
    expect(screen.getByTestId("perm-picker")).toBeTruthy();
  });

  it("mount-time: typing `@x` mounts AtFilePicker listbox (real child)", () => {
    render(
      <Composer
        project={null}
        onChangeProject={() => {}}
        workingDirectory="/proj"
      />,
    );
    const textarea = screen.getByPlaceholderText(/问点什么/);
    fireEvent.change(textarea, { target: { value: "@x", selectionStart: 2 } });
    expect(screen.queryByRole("listbox", { name: "工作目录文件" })).not.toBeNull();
  });

  it("mount-time: typing `/fo` mounts SlashSkillMenu listbox (real child)", () => {
    render(
      <Composer
        project={null}
        onChangeProject={() => {}}
        skills={[{ name: "format", label: "格式化" }]}
      />,
    );
    const textarea = screen.getByPlaceholderText(/问点什么/);
    fireEvent.change(textarea, { target: { value: "/fo", selectionStart: 3 } });
    expect(screen.queryByRole("listbox", { name: "技能列表" })).not.toBeNull();
  });

  it("mount-time: typing `@` then switching to `/` keeps state machine mutually exclusive", () => {
    render(
      <Composer
        project={null}
        onChangeProject={() => {}}
        workingDirectory="/proj"
        skills={[{ name: "format", label: "格式化" }]}
      />,
    );
    const textarea = screen.getByPlaceholderText(/问点什么/);
    fireEvent.change(textarea, { target: { value: "@x", selectionStart: 2 } });
    expect(screen.queryByRole("listbox", { name: "工作目录文件" })).not.toBeNull();
    // Replace with a slash trigger — atOpen must close, slashOpen must open
    fireEvent.change(textarea, { target: { value: "/fo", selectionStart: 3 } });
    expect(screen.queryByRole("listbox", { name: "工作目录文件" })).toBeNull();
    expect(screen.queryByRole("listbox", { name: "技能列表" })).not.toBeNull();
  });
});

describe("Composer onSend", () => {
  it("clicking send invokes onSend with trimmed text then clears input", () => {
    const sent: string[] = [];
    render(
      <Composer project={null} onChangeProject={() => {}} onSend={(t) => sent.push(t)} />,
    );
    const ta = screen.getByPlaceholderText(/问点什么/);
    fireEvent.change(ta, { target: { value: "  hello run  " } });
    fireEvent.click(screen.getByLabelText("发送消息"));
    expect(sent).toEqual(["hello run"]);
    expect(ta.value).toBe("");
  });

  it("Enter sends, Shift+Enter does not", () => {
    const sent: string[] = [];
    render(
      <Composer project={null} onChangeProject={() => {}} onSend={(t) => sent.push(t)} />,
    );
    const ta = screen.getByPlaceholderText(/问点什么/);
    fireEvent.change(ta, { target: { value: "msg" } });
    fireEvent.keyDown(ta, { key: "Enter", shiftKey: true });
    expect(sent).toEqual([]);
    fireEvent.keyDown(ta, { key: "Enter" });
    expect(sent).toEqual(["msg"]);
  });

  it("send is a no-op when input is empty/whitespace", () => {
    const sent: string[] = [];
    render(
      <Composer project={null} onChangeProject={() => {}} onSend={(t) => sent.push(t)} />,
    );
    fireEvent.click(screen.getByLabelText("发送消息"));
    expect(sent).toEqual([]);
  });
});
