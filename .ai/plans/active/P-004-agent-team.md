# P-004: SDLC agent team (P-002 D25)

**Status:** built; first live run pending
**Created:** 2027-01-01
**Why:** until now one agent wrote the spec, the code and the tests and judged its own work. The owner asked for an agent for each part of the lifecycle.

## Done when
1. Every generated project has the lead's team guide, ten agent definitions, Claude Code subagents with restricted tools, and commands that run the team.
2. Reviewers cannot edit files; tests are written before code; `/verify` needs a PASS review.
3. A mechanical security gate exists in every stack and in CI.
4. Repo tests keep agents, subagents, commands and router consistent.
5. A live run of the team on a real slice, with results in §3.

## 1. Built
- `templates/base/.ai/agents/`: `README.md` (team, build loop, handoff rules, use without subagents), `_review-format.md` (severity scale and findings table shared by the reviewers), and ten agents: analyst, architect, test-engineer, builder, code-reviewer, security-reviewer, ui-reviewer, devops, pm, spec-steward. Each file: what it loads, its procedure, its report, what it never does, and what it may write.
- `templates/base/.claude/agents/`: one subagent per agent, pointing to its definition. Tools: reviewers `Read, Grep, Glob, Bash`; pm without `Edit`; the rest full.
- Commands rewritten around the team: `/ingest`, `/change`, `/build` (plan → tests commit → code commit → review loop, max 3 rounds), `/review` (reviewers in parallel), `/verify` (all gates + PASS review + pm summary), new `/release`, `/brief`, `/compact`; `/explain` unchanged. Claude Code and Cursor pointers for each.
- CR template: `## Review` section. Router (`AGENTS.md`): the lead role, the team, the new commands and gates (1454–1473 of 2000 tokens).
- Security: `scripts/check-security.mjs` (`npm run check:security`): known token formats and committed `.env` files fail; literal secret-like assignments warn; `adekit-allow-secret` exempts a line; then `npm audit` at high. Ruff `S` (bandit) rules on the Python API. `security.md` rewritten to what the security-reviewer checks. CI runs the gate for every stack.

## 2. Verified
- Repo: 29 tests pass (20 engine, 9 template invariants including the secret scan).
- All four stacks scaffold with 10 subagents and pass `check`, `check:security`, `check:budget`; next-ts, react-ts-node, react-ts-python also typecheck, lint, test, build; Python `contract:check` with ruff `S` on.
- The new gate found a real problem at once: the next-ts template pinned vitest 3, whose tinypool has two critical advisories (prototype pollution to RCE). Fixed by moving to vitest 5, like the other stacks.

## 3. Open
- **Live run**: not yet run end to end with real subagents. Next: in the bakery validation project (P-003 §6), `/review` the CAP-preorders build, then `/build` CAP-catalog through the full loop; record findings, rounds and cost here.
- Write scopes (e.g. test-engineer writes tests only) are enforced by instruction and by reviewers, not by tools. The studio (M3) enforces them with Agent SDK hooks; a Claude Code PreToolUse hook could do it earlier if the hook input identifies the subagent.
- Cursor runs the roles in one context (no subagents assumed); reviews should use a fresh chat.
- Not yet covered by a gate: accessibility (axe) and Python dependency audit (pip-audit). Candidates for the ui-reviewer and devops setups.
