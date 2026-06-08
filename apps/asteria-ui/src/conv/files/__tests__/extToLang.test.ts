import { describe, expect, test } from "bun:test";

import { EXT_TO_LANG, extToLang } from "../extToLang";

describe("extToLang", () => {
  test("maps TS case-insensitively to typescript", () => {
    expect(extToLang("TS")).toBe("typescript");
    expect(extToLang("ts")).toBe("typescript");
  });

  test("maps Tsx to tsx", () => {
    expect(extToLang("Tsx")).toBe("tsx");
  });

  test("maps py to python", () => {
    expect(extToLang("py")).toBe("python");
  });

  test("maps rs to rust", () => {
    expect(extToLang("rs")).toBe("rust");
  });

  test("unknown ext falls back to plaintext", () => {
    expect(extToLang("xyz")).toBe("plaintext");
  });

  test("empty ext falls back to plaintext", () => {
    expect(extToLang("")).toBe("plaintext");
  });

  test("undefined ext falls back to plaintext", () => {
    expect(extToLang(undefined as unknown as string)).toBe("plaintext");
  });

  test("EXT_TO_LANG has 25 ext keys", () => {
    expect(EXT_TO_LANG.size).toBe(25);
  });

  test("distinct shiki lang count is at least 15", () => {
    expect(new Set(EXT_TO_LANG.values()).size).toBeGreaterThanOrEqual(15);
  });
});
