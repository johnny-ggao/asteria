import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

import {
  frontendChunkSizeWarningLimit,
  frontendRollupOptions,
} from "./vite.shared";
import { vultureRuntimeDevPlugin } from "./vite.runtimeDevPlugin";

export default defineConfig({
  base: "./",
  plugins: [react(), vultureRuntimeDevPlugin()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    host: "127.0.0.1",
    port: 5175,
    strictPort: true,
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: true,
    chunkSizeWarningLimit: frontendChunkSizeWarningLimit,
    rollupOptions: frontendRollupOptions,
  },
});
