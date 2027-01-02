# Testing: next-ts

- Unit/integration: Vitest, colocated in `src/features/<name>/tests/`.
- E2E: Playwright, root `e2e/`, cross-module flows only.
  - Each run gets fresh data: `playwright.config.ts` creates a temp `DATA_DIR` seeded from `e2e/fixtures/data/` (a database project seeds its test database the same way). A test creates or seeds what it needs; it never relies on data left by other tests, on run order or on the developer's data, and never on a dev server that is already running.
  - `E2E_PORT=<free port>` runs the app on another port.
  - Next adds a route announcer (`role="alert"`) to every page: scope role queries to the app (`page.locator("main").getByRole(...)`).
- Every test that verifies a spec item carries `@spec <ID>` in its title or a comment above it (skill `adekit-test-tagging`); `npm run check` traces them.
- Run: `npm test` (unit), `npm run test:e2e`, `npm run typecheck`, `npm run lint`. All must pass before a task is done.
