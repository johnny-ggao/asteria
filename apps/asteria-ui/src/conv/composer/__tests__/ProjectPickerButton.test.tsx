/**
 * ProjectPickerButton.test.tsx — Phase 8 Plan 02 Task 1 (D-23).
 *
 * Verifies the workspace flow added by Phase 8:
 *   - 三态 UI (D-02 默认 / D-03 选定 / D-04+D-18 锁定)
 *   - Tauri @tauri-apps/plugin-dialog 接入 (D-05 / D-07 / D-08)
 *   - 取消选择 noop (D-05 cancel)
 *   - 选定后允许换 (D-06)
 *   - in-flight guard 防重入 (Phase 7 GAP-3 同类风险)
 *
 * Mocks @tauri-apps/plugin-dialog at the module boundary using bun:test
 * `mock.module`. Each test resets the mock via beforeEach so call counts
 * don't leak between cases (T-08-06).
 */

import { describe, it, expect, beforeEach, mock } from "bun:test";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const mockedOpen = mock((_opts: unknown) => Promise.resolve<string | null>(null));

mock.module("@tauri-apps/plugin-dialog", () => ({
  open: (opts: unknown) => mockedOpen(opts),
}));

import { ProjectPickerButton } from "../ProjectPickerButton";

const NO_RECENT: { id: string; label: string; meta: string }[] = [];

beforeEach(() => {
  mockedOpen.mockReset();
  mockedOpen.mockImplementation(() => Promise.resolve<string | null>(null));
});

describe("ProjectPickerButton — workspace 三态 + Tauri dialog", () => {
  it("Test 1 (D-02): 默认未选 state — 文案 '选择工作目录' + 无 is-on + 不 disabled", () => {
    render(
      <ProjectPickerButton
        project={null}
        recentProjects={NO_RECENT}
        onChangeProject={() => {}}
        workingDirectory={null}
        locked={false}
        onPickWorkspace={() => {}}
      />,
    );
    const btn = screen.getByTitle("选择工作目录");
    expect(btn.textContent).toContain("选择工作目录");
    expect(btn.className).not.toContain("is-on");
    expect(btn.disabled).toBe(false);
  });

  it("Test 2 (D-03): 选定 state — basename + is-on + title=完整路径", () => {
    render(
      <ProjectPickerButton
        project={null}
        recentProjects={NO_RECENT}
        onChangeProject={() => {}}
        workingDirectory="/Users/me/projects/vulture"
        locked={false}
        onPickWorkspace={() => {}}
      />,
    );
    const btn = screen.getByTitle("/Users/me/projects/vulture");
    expect(btn.textContent).toContain("vulture");
    expect(btn.className).toContain("is-on");
    expect(btn.disabled).toBe(false);
  });

  it("Test 3 (D-04/D-18): 锁定 state — disabled + tooltip + 不打开 dialog", () => {
    render(
      <ProjectPickerButton
        project={null}
        recentProjects={NO_RECENT}
        onChangeProject={() => {}}
        workingDirectory="/Users/me/projects/vulture"
        locked={true}
        onPickWorkspace={() => {}}
      />,
    );
    const btn = screen.getByTitle("会话开始后工作目录不可更改");
    expect(btn.disabled).toBe(true);
    fireEvent.click(btn);
    expect(mockedOpen.mock.calls.length).toBe(0);
  });

  it("Test 4 (D-05): 点击按钮 → 直接调 open + emit absPath", async () => {
    mockedOpen.mockImplementation(() => Promise.resolve("/Users/me/picked"));
    const picks: string[] = [];
    render(
      <ProjectPickerButton
        project={null}
        recentProjects={NO_RECENT}
        onChangeProject={() => {}}
        workingDirectory={null}
        locked={false}
        onPickWorkspace={(p) => picks.push(p)}
      />,
    );
    fireEvent.click(screen.getByTitle("选择工作目录"));
    await waitFor(() => {
      expect(picks.length).toBe(1);
    });
    expect(mockedOpen.mock.calls.length).toBe(1);
    expect(mockedOpen.mock.calls[0]?.[0]).toEqual({ directory: true, multiple: false });
    expect(picks[0]).toBe("/Users/me/picked");
  });

  it("Test 5 (D-05 取消): dialog 返回 null → 不调 onPickWorkspace", async () => {
    mockedOpen.mockImplementation(() => Promise.resolve(null));
    const picks: string[] = [];
    render(
      <ProjectPickerButton
        project={null}
        recentProjects={NO_RECENT}
        onChangeProject={() => {}}
        workingDirectory={null}
        locked={false}
        onPickWorkspace={(p) => picks.push(p)}
      />,
    );
    fireEvent.click(screen.getByTitle("选择工作目录"));
    await waitFor(() => {
      expect(mockedOpen.mock.calls.length).toBe(1);
    });
    expect(picks.length).toBe(0);
  });

  it("Test 6 (in-flight guard): 连续 3 次点击仅调用 open 一次 (Phase 7 GAP-3 同类防)", async () => {
    mockedOpen.mockImplementation(
      () =>
        new Promise<string | null>((resolve) => {
          setTimeout(() => resolve("/Users/me/picked"), 50);
        }),
    );
    const picks: string[] = [];
    render(
      <ProjectPickerButton
        project={null}
        recentProjects={NO_RECENT}
        onChangeProject={() => {}}
        workingDirectory={null}
        locked={false}
        onPickWorkspace={(p) => picks.push(p)}
      />,
    );
    const btn = screen.getByTitle("选择工作目录");
    fireEvent.click(btn);
    fireEvent.click(btn);
    fireEvent.click(btn);
    await waitFor(
      () => {
        expect(picks.length).toBe(1);
      },
      { timeout: 1500 },
    );
    expect(mockedOpen.mock.calls.length).toBe(1);
  });

  it("Test 7 (D-06): 已选定时允许换 — 点击按钮直接打开 dialog", async () => {
    mockedOpen.mockImplementation(() => Promise.resolve("/new/path"));
    const picks: string[] = [];
    render(
      <ProjectPickerButton
        project={null}
        recentProjects={NO_RECENT}
        onChangeProject={() => {}}
        workingDirectory="/old/path"
        locked={false}
        onPickWorkspace={(p) => picks.push(p)}
      />,
    );
    fireEvent.click(screen.getByTitle("/old/path"));
    await waitFor(() => {
      expect(picks.length).toBe(1);
    });
    expect(picks[0]).toBe("/new/path");
  });
});
