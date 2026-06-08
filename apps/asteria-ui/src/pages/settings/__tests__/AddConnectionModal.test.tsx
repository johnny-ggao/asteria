/**
 * AddConnectionModal — create a custom openai-compatible connection (ADR-0004).
 *
 * Coverage split to stay deterministic under bun's process-global mock.module
 * (a sibling settings test mocks ../../../api/modelSettings, and the component's
 * binding is fixed at first transitive import — see memory: mock pollution):
 *   - pure helpers (parseModels / isValidUrl) are unit-tested directly;
 *   - submit gating is tested via render (no api call, so binding-independent);
 *   - the wire body (kind=openai-compatible) is asserted in the api wrapper test.
 */
import { render, fireEvent } from "@testing-library/react";
import { test, expect } from "bun:test";

import { AddConnectionModal, parseModels, isValidUrl } from "../AddConnectionModal";
import { RuntimeContext } from "../../../runtime/runtimeContext";

test("parseModels splits on newlines/commas, trims, drops empties", () => {
  expect(parseModels("qwen-max\nqwen2.5-72b\n")).toEqual(["qwen-max", "qwen2.5-72b"]);
  expect(parseModels(" a , b ,, c ")).toEqual(["a", "b", "c"]);
  expect(parseModels("   ")).toEqual([]);
});

test("isValidUrl accepts http(s) only", () => {
  expect(isValidUrl("https://x.example.com/v1")).toBe(true);
  expect(isValidUrl("http://localhost:8000/v1")).toBe(true);
  expect(isValidUrl("not-a-url")).toBe(false);
  expect(isValidUrl("ftp://x/y")).toBe(false);
  expect(isValidUrl("")).toBe(false);
});

function findButton(container: HTMLElement, label: string): HTMLButtonElement {
  const btn = Array.from(container.querySelectorAll("button")).find((b) =>
    (b.textContent || "").includes(label),
  );
  if (!btn) {throw new Error(`button not found: ${label}`);}
  return btn;
}

test("创建连接 is disabled until a name + valid URL are present", () => {
  const client = { base: "http://127.0.0.1:9000", token: "t" } as any;
  const { container } = render(
    <RuntimeContext.Provider
      value={{ apiClient: client, profile: null, agents: [], bootstrapped: true, error: null } as any}
    >
      <AddConnectionModal onClose={() => {}} onCreated={() => {}} />
    </RuntimeContext.Provider>,
  );

  expect(findButton(container, "创建连接").disabled).toBe(true);

  const [nameInput, urlInput] = Array.from(container.querySelectorAll("input"));
  fireEvent.change(nameInput, { target: { value: "Qwen" } });
  fireEvent.change(urlInput, { target: { value: "not-a-url" } });
  expect(findButton(container, "创建连接").disabled).toBe(true);

  fireEvent.change(urlInput, { target: { value: "https://x.example.com/v1" } });
  expect(findButton(container, "创建连接").disabled).toBe(false);
});
