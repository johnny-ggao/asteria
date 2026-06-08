export type MemoryCommand =
  | { kind: "remember"; key: string; value: string }
  | { kind: "forget"; key: string };

function sanitizeKey(seed: string) {
  return seed
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 48);
}

export function parseMemoryCommand(input: string): MemoryCommand | null {
  const trimmed = input.trim();
  if (trimmed.length === 0) {return null;}

  if (/^remember:/i.test(trimmed)) {
    const body = trimmed.replace(/^remember:/i, "").trim();
    if (body.length === 0) {return null;}
    const eqIndex = body.indexOf("=");
    if (eqIndex >= 0) {
      const key = body.slice(0, eqIndex).trim();
      const value = body.slice(eqIndex + 1).trim();
      if (!key || !value) {return null;}
      return { kind: "remember", key, value };
    }
    const fallbackKey = sanitizeKey(body) || `manual.${Date.now()}`;
    return { kind: "remember", key: `manual.${fallbackKey}`, value: body };
  }

  if (/^forget:/i.test(trimmed)) {
    const key = trimmed.replace(/^forget:/i, "").trim();
    if (!key) {return null;}
    return { kind: "forget", key };
  }

  return null;
}

export function describeMemoryCommand(command: MemoryCommand) {
  if (command.kind === "remember") {
    return `确认写入记忆「${command.key}」？`;
  }
  return `确认删除记忆「${command.key}」？`;
}
