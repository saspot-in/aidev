# Testing: react-ts-node

- Unit/integration: Vitest, colocated in `<app>/src/features/<name>/tests/`. Api tests use Fastify `app.inject` (no network).
- E2E: Playwright, root `e2e/`, cross-module flows only.
- Every test that verifies a spec item carries `@spec <ID>` in its title or a comment above it (skill `adekit-test-tagging`); `npm run check` traces them.
- Run: `npm test`, `npm run test:e2e`, `npm run typecheck`, `npm run lint`. All must pass before a task is done.
