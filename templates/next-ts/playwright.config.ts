import { cpSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";

// E2E_PORT runs the app on a free port (agents, parallel reviews); default is the normal dev port.
const port = Number(process.env.E2E_PORT ?? 3000);
const url = `http://localhost:${port}`;

// Every run gets fresh data: a temp DATA_DIR seeded from e2e/fixtures/data, used by the dev server and the tests
// (workers inherit it). Never the developer's data, never a server that is already running.
if (!process.env.E2E_DATA_DIR) {
  const dir = mkdtempSync(join(tmpdir(), "e2e-data-"));
  if (existsSync("e2e/fixtures/data")) cpSync("e2e/fixtures/data", dir, { recursive: true });
  process.env.E2E_DATA_DIR = dir;
}
process.env.DATA_DIR = process.env.E2E_DATA_DIR;

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL: url },
  webServer: { command: `npm run dev -- --port ${port}`, url, reuseExistingServer: false, timeout: 120_000 },
});
