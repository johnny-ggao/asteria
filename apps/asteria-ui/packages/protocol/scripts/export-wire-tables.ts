import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import {
  WORKFLOW_STREAMABLE_CANONICAL_TYPES,
  WORKFLOW_WIRE_LIFT_KEYS,
  WORKFLOW_WIRE_TYPE_ALIASES,
} from "../src/v1/workflow";

type WireTablesDoc = {
  aliases: Record<string, string>;
  lift_keys: Record<string, string[]>;
  streamable: string[];
};

const jsonOutputPath = resolve(import.meta.dir, "../wire-tables.json");

function buildWireTablesDoc(): WireTablesDoc {
  return {
    aliases: { ...WORKFLOW_WIRE_TYPE_ALIASES },
    lift_keys: Object.fromEntries(
      Object.entries(WORKFLOW_WIRE_LIFT_KEYS).map(([key, value]) => [key, [...value]]),
    ),
    streamable: [...WORKFLOW_STREAMABLE_CANONICAL_TYPES],
  };
}

async function main() {
  const check = process.argv.includes("--check");
  const doc = buildWireTablesDoc();
  const outputs = [
    {
      path: jsonOutputPath,
      content: `${JSON.stringify(doc, null, 2)}\n`,
    },
  ];

  if (check) {
    for (const output of outputs) {
      const existing = await readFile(output.path, "utf8").catch(() => null);
      if (existing !== output.content) {
        console.error(`Wire tables output is stale: ${output.path}`);
        console.error("Run: bun run wire-tables");
        process.exit(1);
      }
    }
    return;
  }

  for (const output of outputs) {
    await mkdir(dirname(output.path), { recursive: true });
    await writeFile(output.path, output.content);
  }
  console.log(`Wire tables written to ${jsonOutputPath}`);
}

await main();
process.exit(0);
