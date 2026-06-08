/**
 * EditorModal tests.
 *
 * EditorModal uses the shared large Modal host. In the real shell, large modals
 * are portaled to .app-window so their scrim and centering cover the whole app
 * window instead of only the current page content.
 */

import { fireEvent, render } from "@testing-library/react";
import { EditorModal } from "../agents/EditorModal";

function ShellWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div
      data-testid="app-window"
      className="app-window"
      style={{ position: "relative", width: 1280, height: 800, overflow: "hidden" }}
    >
      <div className="shell-body">
        <aside style={{ width: 220 }} />
        <main
          data-testid="content"
          className="content"
          style={{ position: "relative", width: 1060, height: 800, overflow: "hidden" }}
        >
          {children}
        </main>
      </div>
    </div>
  );
}

test("EditorModal renders ed2-scrim against the app window", () => {
  const { getByTestId } = render(
    <ShellWrapper>
      <EditorModal onNav={() => {}} />
    </ShellWrapper>,
  );

  const appWindow = getByTestId("app-window");
  const content = getByTestId("content");
  const scrim = appWindow.querySelector(".ed2-scrim");
  expect(scrim).toBeTruthy();
  expect(content.querySelector(".ed2-scrim")).toBeNull();
});

test("EditorModal renders ed2-modal against the app window", () => {
  const { getByTestId } = render(
    <ShellWrapper>
      <EditorModal onNav={() => {}} />
    </ShellWrapper>,
  );

  const appWindow = getByTestId("app-window");
  const content = getByTestId("content");
  const modal = appWindow.querySelector(".ed2-modal");
  expect(modal).toBeTruthy();
  expect(content.querySelector(".ed2-modal")).toBeNull();
});

test("EditorModal renders toolbar with close button and breadcrumb", () => {
  const { getByTestId } = render(
    <ShellWrapper>
      <EditorModal onNav={() => {}} />
    </ShellWrapper>,
  );

  const appWindow = getByTestId("app-window");
  const bar = appWindow.querySelector(".ed2-bar");
  expect(bar).toBeTruthy();
  // close button
  expect(appWindow.querySelector(".btn-icon")).toBeTruthy();
  // breadcrumb
  expect(appWindow.querySelector(".ed2-crumb")).toBeTruthy();
  expect(appWindow.querySelector(".ed2-crumb-meta")).toBeNull();
  expect(bar?.textContent).not.toContain("lin@vulture.dev");
  expect(bar?.textContent).not.toContain("3 天前");
  expect(bar?.textContent).not.toContain("v1.4");
  // action buttons: 只保留 保存 按钮
  const btns = Array.from(appWindow.querySelectorAll(".ed2-bar .btn"));
  const labels = btns.map((b) => b.textContent?.trim());
  expect(labels).not.toContain("复制");
  expect(labels).not.toContain("归档");
  expect(labels).toContain("保存");
});

test("EditorModal renders left nav with 5 tabs", () => {
  const { getByTestId } = render(
    <ShellWrapper>
      <EditorModal onNav={() => {}} />
    </ShellWrapper>,
  );
  const appWindow = getByTestId("app-window");
  const navItems = appWindow.querySelectorAll(".ed2-nav-item");
  expect(navItems.length).toBe(5);
  const labels = Array.from(navItems).map((n) => n.textContent);
  expect(labels.some((t) => t?.includes("身份"))).toBe(true);
  expect(labels.some((t) => t?.includes("工具"))).toBe(true);
  expect(labels.some((t) => t?.includes("技能"))).toBe(true);
  expect(labels.some((t) => t?.includes("插件"))).toBe(true);
  expect(labels.some((t) => t?.includes("核心文件"))).toBe(true);
});

test("EditorModal keeps tool preset out of the identity tab and shows it on the tools tab", () => {
  const { getByTestId } = render(
    <ShellWrapper>
      <EditorModal onNav={() => {}} />
    </ShellWrapper>,
  );
  const appWindow = getByTestId("app-window");
  expect(appWindow.querySelector('[data-testid="tool-preset-select"]')).toBeNull();

  const toolsNav = Array.from(appWindow.querySelectorAll(".ed2-nav-item")).find((node) =>
    node.textContent?.includes("工具"),
  ) as HTMLButtonElement | undefined;
  expect(toolsNav).toBeTruthy();
  fireEvent.click(toolsNav!);

  expect(appWindow.querySelector('[data-testid="tool-preset-select"]')).toBeTruthy();
});

test("EditorModal renders preview aside on identity tab", () => {
  const { getByTestId } = render(
    <ShellWrapper>
      <EditorModal onNav={() => {}} />
    </ShellWrapper>,
  );
  const appWindow = getByTestId("app-window");
  // Default tab is identity — preview aside should be present
  const preview = appWindow.querySelector(".ed2-preview");
  expect(preview).toBeTruthy();
  expect(appWindow.querySelector(".ed2-preview-label")?.textContent).toBe("预览");
});
