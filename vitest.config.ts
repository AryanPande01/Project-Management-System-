import { defineConfig } from "vitest/config";
import path from "node:path";

/**
 * Vitest configuration. Tests target pure business logic (no DB required).
 * The @/* path alias mirrors tsconfig so imports match the app.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
