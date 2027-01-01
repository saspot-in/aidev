# Testing: next-ts

- Unit/integration: Vitest, colocated in `src/features/<name>/tests/`.
- E2E: Playwright, root `e2e/`, cross-module flows only.
- Every test that verifies a spec item carries `@spec <ID>` in its title or a comment above it (skill `adekit-test-tagging`); `npm run check` traces them.
- Run: `npm test` (unit), `npm run test:e2e`, `npm run typecheck`, `npm run lint`. All must pass before a task is done.
