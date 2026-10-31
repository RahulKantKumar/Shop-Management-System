// Implementation Details: Vite build and dev server configuration.
// Proxies /api calls to the backend SQLite API server, respecting dynamic API_PORT from environment.

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

const apiPort = process.env.API_PORT || "3001";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  base: "./",
  server: {
    host: "::",
    port: 3000,
    hmr: {
      overlay: false,
    },
    proxy: {
      "/api": `http://127.0.0.1:${apiPort}`,
    },
  },
  preview: {
    proxy: {
      "/api": `http://127.0.0.1:${apiPort}`,
    },
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(
    Boolean
  ),
  define: {
    global: "globalThis",
  },
  build: {
    target: "es2022",
  },
  optimizeDeps: {
    include: ["buffer"],
    esbuildOptions: {
      target: "es2022",
    },
  },
  resolve: {
    alias: {
      buffer: "buffer",
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "@tanstack/react-query",
      "@tanstack/query-core",
    ],
  },
}));
