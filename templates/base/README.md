# __PROJECT_NAME__

Built with the adekit method: the spec in `spec/` is the product; code is built from it and checked against it.

## Stack
__STACK_SUMMARY__

## Working on it
Talk to the agent (Claude Code, Cursor or any agent that reads `AGENTS.md`):
- Drop customer input in `inbox/`, then `/ingest`.
- Ask for any change with `/change "..."`, approve the CR, then `/build CR-###` and `/verify CR-###`.
- Ask anything with `/explain "..."`.

`npm run check` proves the spec is consistent and the code matches it. `npm run views:sow` writes a statement of work to `views/sow.md`.
