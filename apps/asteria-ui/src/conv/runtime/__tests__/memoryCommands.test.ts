import { describeMemoryCommand, parseMemoryCommand } from "../memoryCommands";

test("parseMemoryCommand supports explicit remember key=value", () => {
  expect(parseMemoryCommand("remember: pref.theme = dark")).toEqual({
    kind: "remember",
    key: "pref.theme",
    value: "dark",
  });
});

test("parseMemoryCommand synthesizes a manual key when remember has free text", () => {
  const parsed = parseMemoryCommand("remember: User prefers concise answers.");
  expect(parsed?.kind).toBe("remember");
  expect(parsed && "key" in parsed ? parsed.key.startsWith("manual.") : false).toBe(true);
  expect(parsed && "value" in parsed ? parsed.value : "").toBe("User prefers concise answers.");
});

test("parseMemoryCommand supports forget commands", () => {
  expect(parseMemoryCommand("forget: pref.theme")).toEqual({
    kind: "forget",
    key: "pref.theme",
  });
});

test("parseMemoryCommand ignores normal chat text", () => {
  expect(parseMemoryCommand("hello world")).toBeNull();
});

test("describeMemoryCommand returns confirmation copy", () => {
  expect(describeMemoryCommand({ kind: "forget", key: "pref.theme" })).toContain("pref.theme");
});
