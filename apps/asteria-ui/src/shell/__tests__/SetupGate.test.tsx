import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ApiClient } from "../../runtime/apiClient";
import type { BrowserReadiness } from "../../runtime/useBrowserReadiness";
import { SetupGate } from "../SetupGate";

// SetupGate is tested through the REAL useBrowserReadiness hook via the
// component's `apiClient` injection seam — NOT by mocking any module. Mocking
// the shared RuntimeProvider / useBrowserReadiness module pollutes bun's
// suite-wide module registry and breaks unrelated tests that depend on the
// real exports. Dependency injection keeps this suite hermetic.

/** A fake ApiClient whose get() resolves a fixed readiness (or rejects). */
function clientReturning(value: BrowserReadiness | Error): ApiClient {
  const get = (async () => {
    if (value instanceof Error) {throw value;}
    return value;
  }) as ApiClient["get"];
  return {
    base: "http://127.0.0.1:9999",
    token: "tok",
    get,
    post: (async () => undefined) as ApiClient["post"],
    postForm: (async () => undefined) as ApiClient["postForm"],
    put: (async () => undefined) as ApiClient["put"],
    patch: (async () => undefined) as ApiClient["patch"],
    delete: (async () => undefined) as ApiClient["delete"],
  } satisfies ApiClient;
}

describe("SetupGate", () => {
  test("setting_up renders the spinner hero + heading + 环境设置中 badge", async () => {
    const { container } = render(
      <SetupGate apiClient={clientReturning({ ready: false, state: "setting_up" })} />,
    );

    await waitFor(() => {
      expect(screen.getByText("正在设置环境…")).toBeTruthy();
    });
    expect(screen.getByText("环境设置中")).toBeTruthy();

    const spinner = container.querySelector(".sas-spin");
    expect(spinner).toBeTruthy();
    expect(spinner?.getAttribute("aria-hidden")).toBe("true");

    // hero uses the existing empty-state primitive, not a danger block
    expect(container.querySelector(".state-slice.is-empty")).toBeTruthy();
    expect(container.querySelector(".msg-error")).toBeNull();
  });

  test("ready renders nothing (the gate does not block the app)", async () => {
    const { container } = render(
      <SetupGate apiClient={clientReturning({ ready: true, state: "ready" })} />,
    );
    // Wait a tick for the initial fetch to resolve, then assert nothing renders.
    await waitFor(() => {
      expect(container.firstChild).toBeNull();
    });
  });

  test("null apiClient renders nothing", () => {
    const { container } = render(<SetupGate apiClient={null} />);
    expect(container.firstChild).toBeNull();
  });

  test("unavailable renders a warning banner (not msg-error) with reason + 重试设置 retry", async () => {
    const reason = "offline: download failed";
    const { container } = render(
      <SetupGate apiClient={clientReturning({ ready: false, state: "unavailable", reason })} />,
    );

    await waitFor(() => {
      expect(container.querySelector(".state-slice.is-warn")).toBeTruthy();
    });

    // warning hue, NOT the danger msg-error wall
    expect(container.querySelector(".msg-error")).toBeNull();
    expect(screen.getByText("浏览器能力暂不可用")).toBeTruthy();

    // The backend reason is rendered VERBATIM in the mono diagnostic style;
    // the component invents no path/token/AGENT_BROWSER_HOME of its own.
    const diagnostic = container.querySelector(".msg-error-body");
    expect(diagnostic?.textContent).toBe(reason);
    expect(container.textContent).not.toContain("AGENT_BROWSER_HOME");

    const retryBtn = screen.getByRole("button", { name: "重试设置" });
    expect(retryBtn.className).toContain("btn-primary");
    // Clicking retry must not throw — it re-fires the readiness fetch.
    fireEvent.click(retryBtn);
  });

  test("hard error renders the danger msg-error block with code: message", async () => {
    const { container } = render(
      <SetupGate
        apiClient={clientReturning(
          Object.assign(new Error("provision crashed"), {
            code: "internal" as const,
            status: 500,
          }),
        )}
      />,
    );
    await waitFor(() => {
      expect(container.querySelector(".msg-error")).toBeTruthy();
    });
    expect(screen.getByText("环境设置遇到问题")).toBeTruthy();
    expect(container.querySelector(".msg-error-body")?.textContent).toContain(
      "internal: provision crashed",
    );
  });
});
