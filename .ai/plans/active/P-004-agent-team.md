# P-004: SDLC agent team (P-002 D25)

**Status:** built; first live run done (one slice, 3 review rounds, PASS)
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

## 2a. Live run (bakery, CR-001 CAP-preorders), 2027-01-01
Real Claude Code subagents, each told to load its `.claude/agents/` and `.ai/agents/` files; the lead (main session) answered owner questions as the simulated owner and committed every step. 14 commits in the bakery repo (2f2f516..ebe5c85).
- **Loop**: review of the existing build → analyst + architect spec fixes → test-engineer tests first (commit) → builder (commit) → review, three times. Round 1: 3 × CHANGES REQUIRED (2 blockers, 12 majors, 17 minors, merged into 11 items). Round 2: code PASS, security and UI 1 major each. Round 3: all three PASS (5 minors left as follow-ups). It converged at the 3-round limit.
- **Cost**: about 20 agent runs (16 spawned; analyst and architect continued across rounds). Each run carried about 90–180k tokens of context. The earlier estimate of "about six sub-agents" was far too low: one slice with fixes costs three rounds × (spec + tests + code + 3 reviews).
- **Tests**: 24 → 302 (round-1 fix) → 370. The builder never edited a test (lead checked `git diff <test commit>` on test paths each round).
- **Caught by reviewers, missed by the one-agent build and by the lead**: ReDoS in the email check (20k chars 1.6 s); no rate limit; IPv6 clients owning a /64 bypass a per-address limit; `::ffff:` mapped IPv4 as a second key; non-atomic writes and stale temp copies holding personal data; an invalid field's focus ring at 1.44:1 because the shadcn invalid style overrides the focus ring; field contrast 1.3–1.5:1 from the theme tokens.
- **Spec gaps the reviews forced into the spec**: R10–R17 (lengths, digits, per-order caps), AC6–AC9 (limit, privacy link, save failure, error page), CON-4..9, Q12–Q31. Reviews work as requirement discovery, not only defect finding.
- **Template defects found and fixed here**: theme `--input`/`--ring` below 3:1 and `outline-ring/50`; Next 16 rewriting AGENTS.md on `dev`/`build` (`agentRules: false`, `experimental.agentUpgrade: false`); missing Playwright browser (ui-reviewer step 1); next-ts Vitest without `@` and `server-only` aliases (`server-only` now a dependency); ESLint linting `views/` reviewer scratch; reviewer rounds reusing one data copy.
- **Process issues**: the test-engineer once wrote a reference implementation outside the repo (deleted; `test-engineer.md` forbids it); a reviewer could not delete its previous round's data (safety check) → per-round files.

## 3. Open
- **Second live run**: `/build` a new capability (CAP-catalog) from plan to `/verify` without an existing build, to measure the loop from zero; and `/ingest` a change mid-slice.
- Template follow-ups from the run: the shadcn CLI (4.24) added an npm `cn` package to a project that already has `@/lib/utils` (builder removed it; find the cause); the `radix-ui` umbrella pulls 57 packages (prefer per-primitive packages); ring strength per use instead of at token level; a `.env` empty-value rule for settings parsing in `security.md` or `stack.md`.
- Cost control: reviewers rerun the whole range each round; a round-N review could be scoped to the fix diff plus the round-(N-1) findings.
- Write scopes (e.g. test-engineer writes tests only) are enforced by instruction and by reviewers, not by tools. The studio (M3) enforces them with Agent SDK hooks; a Claude Code PreToolUse hook could do it earlier if the hook input identifies the subagent.
- Cursor runs the roles in one context (no subagents assumed); reviews should use a fresh chat.
- Not yet covered by a gate: accessibility (axe) and Python dependency audit (pip-audit). Candidates for the ui-reviewer and devops setups.
