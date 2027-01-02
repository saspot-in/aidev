# Testing: react-ts-python

- Api: pytest, colocated in `apps/api/app/features/<name>/tests/` (FastAPI `TestClient`, no network).
- Web: Vitest, colocated in `apps/web/src/features/<name>/tests/`.
- E2E: Playwright, root `e2e/`, cross-module flows only.
  - Each run gets fresh data: `playwright.config.ts` creates a temp `DATA_DIR` seeded from `e2e/fixtures/data/` (a database project seeds its test database the same way). A test creates or seeds what it needs; it never relies on data left by other tests, on run order or on the developer's data, and never on a dev server that is already running.
- Every test that verifies a spec item carries `@spec <ID>` in its name or a comment above it (skill `adekit-test-tagging`); `npm run check` traces them.
- Run: `npm test` (web + api), `npm run test:e2e`, `npm run typecheck` (tsc + mypy), `npm run lint` (eslint + ruff), `npm run contract:check`. All must pass before a task is done.
