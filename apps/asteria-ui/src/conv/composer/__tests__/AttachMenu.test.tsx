/**
 * AttachMenu.test.tsx — Phase 05 Plan 04 (COMP-02).
 *
 * Covers trigger render, popover open, Browse project callback,
 * stub toast for unimplemented actions, and outside-click close.
 */

import { describe, it, expect, beforeEach, mock } from "bun:test";
import { render, screen, fireEvent } from "@testing-library/react";

const mockedInfo = mock(() => {});

mock.module("sonner", () => ({
  toast: { info: mockedInfo },
}));

import { AttachMenu } from "../AttachMenu";

beforeEach(() => {
  mockedInfo.mockReset();
});

describe("AttachMenu", () => {
  it("renders trigger with + icon and label 添加", () => {
    render(<AttachMenu onBrowseProject={() => {}} />);
    const trigger = screen.getByRole("button", { name: /添加/ });
    expect(trigger.textContent).toContain("添加");
    expect(trigger.querySelector("svg")).not.toBeNull();
  });

  it("opens popover with 5 menu items, section header, and recent fixture", () => {
    render(<AttachMenu onBrowseProject={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /添加/ }));
    const menu = screen.getByRole("menu", { name: "附加菜单" });
    expect(menu).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: /上传文件…/ })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: /上传图片…/ })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: /截屏并附加/ })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: /从剪贴板粘贴/ })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: /从项目文件…/ })).toBeTruthy();
    expect(screen.getByText("最近文件")).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: /tokens\.css/ })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: /00-base\.css/ })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: /hover-scrollbar\.png/ })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: /composer\.tsx/ })).toBeTruthy();
  });

  it("Browse project calls onBrowseProject and closes popover", () => {
    const onBrowseProject = mock(() => {});
    render(<AttachMenu onBrowseProject={onBrowseProject} />);
    fireEvent.click(screen.getByRole("button", { name: /添加/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: /从项目文件…/ }));
    expect(onBrowseProject).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu", { name: "附加菜单" })).toBeNull();
  });

  it("Upload file stub shows toast and does not call onBrowseProject", () => {
    const onBrowseProject = mock(() => {});
    render(<AttachMenu onBrowseProject={onBrowseProject} />);
    fireEvent.click(screen.getByRole("button", { name: /添加/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: /上传文件…/ }));
    expect(mockedInfo).toHaveBeenCalledWith("功能即将支持");
    expect(onBrowseProject).not.toHaveBeenCalled();
    expect(screen.queryByRole("menu", { name: "附加菜单" })).toBeNull();
  });

  it("outside click closes popover", () => {
    render(<AttachMenu onBrowseProject={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /添加/ }));
    expect(screen.getByRole("menu", { name: "附加菜单" })).toBeTruthy();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu", { name: "附加菜单" })).toBeNull();
  });
});
