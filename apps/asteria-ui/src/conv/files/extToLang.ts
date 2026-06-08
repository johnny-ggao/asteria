const EXT_ENTRIES: ReadonlyArray<readonly [string, string]> = [
  ["ts", "typescript"],
  ["tsx", "tsx"],
  ["js", "javascript"],
  ["jsx", "jsx"],
  ["mjs", "javascript"],
  ["cjs", "javascript"],
  ["py", "python"],
  ["rs", "rust"],
  ["go", "go"],
  ["json", "json"],
  ["jsonc", "json"],
  ["css", "css"],
  ["scss", "scss"],
  ["sass", "scss"],
  ["html", "html"],
  ["htm", "html"],
  ["md", "markdown"],
  ["mdx", "markdown"],
  ["yaml", "yaml"],
  ["yml", "yaml"],
  ["toml", "toml"],
  ["sh", "bash"],
  ["bash", "bash"],
  ["zsh", "bash"],
  ["sql", "sql"],
];

export const EXT_TO_LANG: ReadonlyMap<string, string> = new Map(EXT_ENTRIES);

export function extToLang(ext: string | undefined | null): string {
  if (!ext) {
    return "plaintext";
  }
  return EXT_TO_LANG.get(ext.toLowerCase()) ?? "plaintext";
}

export const SHIKI_LANG_WHITELIST: string[] = [...new Set(EXT_TO_LANG.values())];
