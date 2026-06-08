import { useMemo } from "react";
import { fireEvent, render } from "@testing-library/react";
import { test, expect } from "bun:test";
import { AppWindow } from "../AppWindow";
import { Sidebar } from "../Sidebar";
import { useAppSettings } from "../../stores/useAppSettings";
import {
  TitlebarToolbarProvider,
  useTitlebarToolbarActions,
} from "../TitlebarToolbar";

function TrailingProbe({ label }: { label: string }) {
  const actions = useMemo(
    () => <button type="button">{label}</button>,
    [label],
  );
  useTitlebarToolbarActions(actions);
  return null;
}

test("registers titlebar actions when data-native-shell is set", () => {
  document.documentElement.setAttribute("data-native-shell", "true");

  const { getByTestId, getByRole, unmount } = render(
    <TitlebarToolbarProvider
      sidebarMode="expanded"
      onToggleSidebar={() => {}}
    >
      <TrailingProbe label="历史" />
    </TitlebarToolbarProvider>,
  );

  expect(getByTestId("shell-titlebar-toolbar")).toBeTruthy();
  expect(getByRole("button", { name: "历史" })).toBeTruthy();

  unmount();
  document.documentElement.removeAttribute("data-native-shell");
});

test("renders sidebar toggle beside traffic lights when data-native-shell is set", () => {
  document.documentElement.setAttribute("data-native-shell", "true");

  const { getByTestId, getByRole, unmount } = render(
    <TitlebarToolbarProvider
      sidebarMode="expanded"
      onToggleSidebar={() => {}}
    >
      <div />
    </TitlebarToolbarProvider>,
  );

  expect(getByTestId("shell-titlebar-toolbar-leading")).toBeTruthy();
  expect(getByRole("button", { name: "收起侧边栏" })).toBeTruthy();

  unmount();
  document.documentElement.removeAttribute("data-native-shell");
});

test("does not register titlebar actions in browser dev", () => {
  document.documentElement.removeAttribute("data-native-shell");

  const { queryByTestId, unmount } = render(
    <TitlebarToolbarProvider
      sidebarMode="expanded"
      onToggleSidebar={() => {}}
    >
      <TrailingProbe label="历史" />
    </TitlebarToolbarProvider>,
  );

  expect(queryByTestId("shell-titlebar-toolbar")).toBeNull();
  unmount();
});

test("titlebar collapse button fully hides sidebar (rail mode)", () => {
  document.documentElement.setAttribute("data-native-shell", "true");
  useAppSettings.setState({ sidebarMode: "expanded" });

  const { getByRole, unmount } = render(
    <AppWindow>
      <Sidebar active="conv" onNav={() => {}} onCollapse={() => {}} />
    </AppWindow>,
  );

  fireEvent.click(getByRole("button", { name: "收起侧边栏" }));
  expect(useAppSettings.getState().sidebarMode).toBe("rail");
  expect(document.querySelector(".app-window")?.getAttribute("data-sidebar")).toBe("rail");

  unmount();
  useAppSettings.setState({ sidebarMode: "expanded" });
  document.documentElement.removeAttribute("data-native-shell");
});

test("titlebar expand label when sidebar is fully collapsed", () => {
  document.documentElement.setAttribute("data-native-shell", "true");

  const { getByRole, unmount } = render(
    <TitlebarToolbarProvider sidebarMode="rail" onToggleSidebar={() => {}}>
      <div />
    </TitlebarToolbarProvider>,
  );

  expect(getByRole("button", { name: "展开侧边栏" })).toBeTruthy();

  unmount();
  document.documentElement.removeAttribute("data-native-shell");
});
