import { cpSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";

// Every run gets fresh data: a temp DATA_DIR seeded from e2e/fixtures/data, used by the dev servers and the tests
// (workers inherit it). Never the developer's data, never a server that is already running.
if (!process.env.E2E_DATA_DIR) {
  const dir = mkdtempSync(join(tmpdir(), "e2e-data-"));
  if (existsSync("e2e/fixtures/data")) cpSync("e2e/fixtures/data", dir, { recursive: true });
  process.env.E2E_DATA_DIR = dir;
}
process.env.DATA_DIR = process.env.E2E_DATA_DIR;

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL: "http://localhost:5173" },
  webServer: { command: "npm run dev", url: "http://localhost:5173", reuseExistingServer: false, timeout: 120_000 },
});
