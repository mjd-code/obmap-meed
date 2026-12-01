import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    // Central cold archive (_archive/) is frozen/legacy reference and excluded from active Vitest runs.
    exclude: ["_archive/**"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@sidra/sdk": path.resolve(__dirname, "./src/sdk"),
    },
  },
});
