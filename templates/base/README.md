# __PROJECT_NAME__

Built with the adekit method: the spec in `spec/` is the product; code is built from it and checked against it.

## Stack
__STACK_SUMMARY__

## Working on it
Talk to the agent (Claude Code, Cursor or any agent that reads `AGENTS.md`). It leads a team of specialist agents (`.ai/agents/`): analyst, architect, test-engineer, builder, code/security/UI reviewers, devops, pm and spec-steward.
- Drop customer input in `inbox/`, then `/ingest`.
- Ask for any change with `/change "..."`, approve the CR, then `/build CR-###` (plan, tests first, code, review loop) and `/verify CR-###`.
- `/release` to ship, `/brief` for status, `/explain "..."` for anything about the product.

Gates: `npm run check` (spec consistent, every criterion tested, code matches the module specs) and `npm run check:security` (secret scan, `npm audit`). `npm run views:sow` writes a statement of work to `views/sow.md`.
