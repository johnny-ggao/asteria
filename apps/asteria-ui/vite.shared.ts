const NODE_MODULES = "/node_modules/";

function hasPackage(id: string, packageName: string): boolean {
  return id.includes(`${NODE_MODULES}${packageName}/`);
}

function hasScopedPackage(id: string, scope: string): boolean {
  return id.includes(`${NODE_MODULES}${scope}/`);
}

export function frontendManualChunks(id: string): string | undefined {
  const normalizedId = id.replaceAll("\\", "/");

  if (!normalizedId.includes(NODE_MODULES)) {
    return undefined;
  }

  if (
    hasPackage(normalizedId, "react") ||
    hasPackage(normalizedId, "react-dom") ||
    hasPackage(normalizedId, "scheduler")
  ) {
    return "vendor-react";
  }

  // Renderer packages share Rollup helpers with markdown dependencies; forcing
  // them into a separate AI chunk can create vendor <-> vendor-ai cycles.
  if (
    hasPackage(normalizedId, "shiki") ||
    hasScopedPackage(normalizedId, "@shikijs") ||
    hasPackage(normalizedId, "mermaid") ||
    hasPackage(normalizedId, "katex") ||
    hasPackage(normalizedId, "cytoscape") ||
    hasPackage(normalizedId, "dagre")
  ) {
    return undefined;
  }

  if (
    hasPackage(normalizedId, "lucide-react") ||
    hasPackage(normalizedId, "radix-ui") ||
    hasScopedPackage(normalizedId, "@radix-ui") ||
    hasPackage(normalizedId, "cmdk") ||
    hasPackage(normalizedId, "sonner") ||
    hasPackage(normalizedId, "motion")
  ) {
    return "vendor-ui";
  }

  if (hasScopedPackage(normalizedId, "@tauri-apps")) {
    return "vendor-tauri";
  }

  return "vendor";
}

export const frontendChunkSizeWarningLimit = 3000;

export const frontendRollupOptions = {
  output: {
    manualChunks: frontendManualChunks,
  },
};
