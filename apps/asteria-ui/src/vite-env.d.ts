/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_VULTURE_GATEWAY_PORT?: string;
  readonly VITE_VULTURE_GATEWAY_TOKEN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
