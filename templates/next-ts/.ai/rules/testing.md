# Testing: next-ts

- Unit/integration: Vitest, colocated in `src/features/<name>/tests/`.
- E2E: Playwright, root `e2e/`, cross-module flows only.
  - `E2E_PORT=<free port>` runs the app on another port; e2e that rewrites data files runs with `--workers=1` against a copy of the data.
  - Next adds a route announcer (`role="alert"`) to every page: scope role queries to the app (`page.locator("main").getByRole(...)`).
- Every test that verifies a spec item carries `@spec <ID>` in its title or a comment above it (skill `adekit-test-tagging`); `npm run check` traces them.
- Run: `npm test` (unit), `npm run test:e2e`, `npm run typecheck`, `npm run lint`. All must pass before a task is done.
