import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig(({ mode }) => ({
  base: mode === "production" ? "/habits/" : "/",
  server: {
    proxy: {
      "/dev-api": {
        target: "http://localhost:3001",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/dev-api/, ""),
      },
    },
  },
  plugins: [
    react({
      babel: { plugins: [] },
      fastRefresh: false,
    }),
  ],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    assetsDir: "assets",
    minify: "terser",
    sourcemap: false,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (
            id.includes("node_modules/react/") ||
            id.includes("node_modules/react-dom/") ||
            id.includes("node_modules/react-router")
          ) {
            return "react-vendor";
          }
          if (id.includes("node_modules/lucide-react")) {
            return "icons-vendor";
          }
          if (
            id.includes("node_modules/@nextui-org") ||
            id.includes("node_modules/@heroui") ||
            id.includes("node_modules/@react-aria") ||
            id.includes("node_modules/@react-stately") ||
            id.includes("node_modules/framer-motion")
          ) {
            return "ui-vendor";
          }
          if (id.includes("node_modules/@dnd-kit")) {
            return "dnd-vendor";
          }
        },
      },
    },
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
}));