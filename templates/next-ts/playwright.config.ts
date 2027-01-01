import { defineConfig } from "@playwright/test";

// E2E_PORT runs the app on a free port (agents, parallel reviews); default is the normal dev port.
const port = Number(process.env.E2E_PORT ?? 3000);
const url = `http://localhost:${port}`;

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL: url },
  webServer: { command: `npm run dev -- --port ${port}`, url, reuseExistingServer: true, timeout: 120_000 },
});
