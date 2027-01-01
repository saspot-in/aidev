import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit tests live in src/**/tests; e2e/ belongs to Playwright and must not be picked up by vitest.
// `@` matches the tsconfig path. `server-only` maps to its empty build so guarded server modules stay
// testable; the package does not export `empty.js`, so the alias points at the file itself.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)),
    },
  },
  test: { include: ["src/**/*.test.{ts,tsx}"] },
});
