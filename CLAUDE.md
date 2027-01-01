# adekit — repo guide (this repo builds the scaffolder)

Terse mode: no filler. Code/commits: write normal.

- Design + decisions: `.ai/plans/active/P-002-ade.md` (ADE initializer; supersedes P-001, now in `.ai/plans/done/`). Do not relitigate its §2/§3.
- `templates/base/` = files copied into every generated project. `templates/<stack>/` = overlay (`templates/_web/` = shared by the two split stacks). Edit those, not generated output.
- CLI: `src/cli.mjs` (plain ESM, no build). Stack registry: `STACKS` in that file (`none` = method only). Engine (`adekit check`, `views`): `src/engine/`, tests `npm test`. M1 plan: `.ai/plans/active/P-003-m1-method-engine.md`.
- Agent team (P-002 D25): definitions `templates/base/.ai/agents/`, Claude Code subagents `templates/base/.claude/agents/`, commands `templates/base/.ai/commands/`. `test/templates.test.mjs` keeps them consistent.
- Skill catalog: `skills/` (`adekit-*` and `caveman` = core, always installed; every agent reports in caveman, P-002 D26). Index helper: `templates/base/scripts/build-skills-index.mjs`.
- Stacks verified by scaffolding to a temp dir, `npm install`, then `typecheck`, `lint`, `test`, `build` (python stack also `npm run setup:api`, `contract:check`).
- Verify a change: scaffold to a temp dir, then `npm install && npm run typecheck && npm run lint && npm run build && npm run check && npm run check:security && npm run check:budget`.
- Budget: generated `AGENTS.md` + `spec/index.md` ≤ 2000 tokens.
