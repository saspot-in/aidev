# P-004: SDLC agent team (P-002 D25)

**Status:** built; two live runs done (a fix round on an existing slice: 3 review rounds; a new capability from zero: 2 review rounds)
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

## 2b. Live run 2 (bakery, CR-001 CAP-catalog from zero), 2027-01-02
Same setup, after the run-1 template fixes. 15 commits on branch `cr/CR-001-online-preorders` (7c43e56..0b20ca6). The slice adds the app's first authentication (shared staff password, in-memory sessions), a staff products page and shown prices on the order form.
- **Loop**: analyst questions first (Q32–Q49, then Q50–Q54 from the architect and the security review) → spec → architect plan → test-engineer (its 4 design questions went back to the architect before the test commit) → builder → review. Round 1: code **PASS** (3 minors), security 1 major, UI 1 blocker and 1 major. Round 2, scoped to the fix diff and the round-1 findings: all three **PASS**. Converged in 2 rounds (run 1: 3).
- **Cost**: 9 spawned agents and about 17 continuations; contexts of 90–330k tokens. The 5-hour usage limit stopped all three reviewers mid-round; `SendMessage` resumed them where they stopped. The interrupted ui-reviewer left a dev server running; the lead found it by process list and handed it back.
- **Tests**: 370 → 767 → 846 unit, 19 e2e. The builder never edited a test; when an e2e test was wrong (it counted Next's route announcer as an alert) the builder stopped and the test-engineer fixed it.
- **Reading is not running**: the code reviewer judged the toggle's action swap safe by reading React internals; the ui-reviewer pressed it three times in a browser and it saved nothing while showing "Saved." (blocker). Rule added: runtime behaviour judged only by reading is reported as "not run".
- **Security review changed an owner decision**: measured 282 sign-in guesses/s from distinct /64s (~1.3M/h with a free /48) against a 12-character human password; the owner moved to ≥ 20 characters with a generator and a cross-connection alert instead of a lock that attackers could trigger.
- **Lead error**: the lead told the builder not to touch spec files, contradicting its role (it owns `implemented:` flags); the builder followed the lead and reported it. `/build` now names the flags in the builder's step.
- **Spec growth**: Q32–Q54, CAP-catalog AC4–AC21 and R1–R15, CAP-preorders.AC10, CON-10, CON-11, NFR-3, MOD-staff-access.
- **Template fixes from this run** (branch `live-run-2-fixes`): security scan does not warn on fake credentials in test files (token formats still fail); next-ts Playwright `E2E_PORT`; next-ts testing rule on the route announcer and one worker for data-writing e2e; code-reviewer "not run" rule; `/build` flags and scoped later rounds; `components/` in the conventions layout.

## 2c. Maintenance (branch `maintenance-1`), 2027-01-02
Follow-ups from the runs, verified on fresh next-ts, react-ts-node and react-ts-python scaffolds.
- **Review tiers**: `/review` always runs the code-reviewer; the security-reviewer only when the range touches a risk area (server actions, route handlers, API, auth or sessions, input parsing, settings or env, storage, external calls, dependency manifests, CI or deploy), otherwise the code-reviewer checks `security.md` and says so; the ui-reviewer only when UI changes. Later rounds rerun only reviewers with blockers or majors, plus any whose area the fix touched.
- **Rules**: settings parsed at startup, empty values count as unset; session cookie attributes and expiry; next-ts cookie expiry with `maxAge: 0` and `next dev --experimental-https` for Safari; focus after submit, page swap and in-place save; `aria-disabled` pending buttons; invalid fields keep a 3:1 ring; repeated controls grouped and named.
- **shadcn `cn`**: cause found. shadcn 4.24 imports `cn` from the `cn` package (shadcn's drop-in for clsx + tailwind-merge) in every component it adds. The stacks now depend on `cn` and `@/lib/utils` re-exports it; clsx and tailwind-merge are dropped. The `radix-ui` umbrella is kept (shadcn's default, tree-shaken at build; the install count does not reach the bundle); preset in `.ai/libs/presets/radix-ui.md`.
- **Third-party notices**: filled for every bundled skill family and copied to `.ai/skills/THIRD_PARTY_NOTICES.md` in each project.
- **Gates**: `check:security` runs `pip-audit` in the API venv for the python stack (any finding fails); `e2e/a11y.spec.ts` runs axe (WCAG 2.2 A/AA, serious and critical fail) and the ui-reviewer runs it first.
- **Write scopes enforced by tools**: `scripts/guard-scope.mjs` is a PreToolUse hook in the frontmatter of the 7 writing subagents; it blocks Edit/Write outside the agent's scope (the builder may touch spec files only on `implemented:` lines). Bash writes are not covered; reviewers still flag out-of-scope edits.

## 2d. Live run 3 (bakery, CR-002 mid-build change + release), 2027-01-02
Headless Claude Code (`claude -p --resume`, acceptEdits, git/npm allowlist) on the bakery after syncing the method files by hand (no `adekit upgrade` yet). Maria's email (inbox) asks for a Friday 14:00 cutoff for Saturday pickups, self-cancel with pickup code and email, and a vague reminder; it changes the verified CAP-preorders.
- **Flow**: `/ingest` → 17 questions (2 duplicates) → answers → CR-002 with R8 split, AC11–AC15, `cancelledAt`, bake-list filter; reminder email became a non-goal. `/build` cut 6 slices (S1 cutoff, S2 cancelledAt and store port, S3 cancel service and rate limit, S4 /cancel page, S5 .ics, S6 bake-list filter), each tests → code → review; S3 and S4 took 3 rounds, S5 2. Then `/verify` (all gates PASS), close, merge to local main, `/release` with devops: CHANGELOG.md and a local tag v0.1.0, no push.
- **Reviews found real bugs**: CRLF injection in the .ics output (security), missing security headers and `X-Content-Type-Options`, pending-button and theme-token a11y (UI). `/cancel` was added to the axe page list by the test-engineer.
- **Guards in a real session**: in headless Claude Code, guard-scope blocked out-of-scope edits (test-engineer on source, builder on spec text) and allowed the builder's `implemented:` flag. The lead still delegated 4 small fixes to the plugin agent `caveman:cavecrew-builder` (no project rules, no guard) despite the exact-name rule; guard-team now blocks that, and the release session used only project agents.
- **Cost and time**: $40.3 and about 3 h of agent time (ingest $1.3, build $34.5 over 168 min, verify and release $4.5 over 9 min). Drivers: every subagent starts cold and rereads rules and spec; all reviewers in round 1 of every slice; full gates after every step; 6 thin slices for a small CR. One call hit the 5-hour usage limit mid-review; `--resume` continued it.
- **Defects found** (fixed on `live-run-3-fixes`):
  - 6 of 10 subagents never loaded: unquoted YAML descriptions containing `: `; Claude Code skipped them silently and the lead fell back to a plugin agent. Descriptions quoted, frontmatter test added, exact-name rule in AGENTS.md.
  - The lead asked the owner a design question (where the deadline check lives). The architect now decides internal design with a one-line reason.
  - `adekit check` rejected split IDs (`CAP-preorders.R8a`), so agents renamed spec rows to suit the tool. IDs take one lowercase suffix letter.
  - The inbox file was never archived, so doctor failed for the whole build. The `/ingest` lead now checks the move.
  - The changelog claimed unimplemented work (closed days) from the still-open CR-001. It now claims only implemented work from closed CRs.
  - A `CON-5` placeholder in an HTML comment (invisible to check) became a duplicate CON-5, and devops tagged that commit without rerunning the gates. Tags go only on a gated commit; new IDs take the next free number.

## 2e. Follow-ups to run 3 (branch `cost-1`), 2027-01-02
- **Cost levers**: slices are whole behaviours, not layers (a CR with up to about 8 criteria and rows is one or two slices); the plan carries a brief per slice that the lead hands to every agent; the builder runs typecheck and the slice's tests while working and the full gates once; `pm` on haiku, `spec-steward`, `code-reviewer` and `devops` on sonnet, the rest inherit (verified: pm ran on haiku 4.5). Saving not yet measured on a full run.
- **Lead guard**: `guard-scope.mjs --lead` in `.claude/settings.json`; calls without `agent_type` are the lead's and may write only `changes/`. Verified in headless Claude Code. `ADEKIT_LEAD_GUARD=off` for a human who wants direct edits.
- **Router budget**: `adekit check` warns on index lines over 140 chars; AGENTS.md 1407 → 1311 adjusted tokens. Bakery 1936 → 1774.
- **Harness note**: a `claude -p` started from inside another Claude Code session inherits its `CLAUDE_CODE_*` variables; one subagent wrote into the parent's workspace. Strip them (`env -u`) for headless runs.

## 2f. Live run 4 (bakery, CR-003 order note + pickup list), 2027-01-02
Measures the cost levers of §2e. Fresh lead session (run 3 resumed one long session), headless Claude Code, Sonnet 4.6 as session model, project upgraded with `adekit upgrade`. Maria asks for an order note (allergies) and a staff pickup list with a collected tick. CR-003: CAP-preorders.AC16–AC17 and R18, new CAP-pickup-list (AC1–AC7, R1–R2), `note` and `collectedAt` on ENT-Order: 12 verifiable items (CR-002: about 8).

| Phase | Run 3 (CR-002) | Run 4 (CR-003) |
|---|---|---|
| ingest + answers | $1.29 | $2.09 (architect impact now at ingest) |
| build + review + verify | $34.50, 6 slices, 168 min | $15.88, 2 slices, 66 min |
| release | $4.49 (three rounds of fixes) | $2.06 |
| total | $40.28 | $20.03 |

- **Levers worked**: 2 slices instead of 6 for a larger CR; build 54% cheaper, total 50%, time 61% shorter. `pm` ran on haiku (\$0.09). Review rounds: slice 1 two, slice 2 two, UI two.
- **Guards held in a live session**: guard-scope stopped the builder writing test files twice; guard-team blocked `caveman:cavecrew-builder`; the lead guard blocked the lead editing `order-form.tsx`. Each blocked attempt still costs a turn.
- **Lead skipped the ui-reviewer** on a CR that added a page and a form field, although `/review` required it. Run afterwards at the owner's request ($2.38): real findings, and `/staff/pickup` joined the axe pages. Fix: `scripts/review-plan.mjs` lists required reviewers from the changed paths; `/review` runs every listed one, `/verify` checks each has a PASS.
- **Lead asked the owner about implementation practice** (date fallback, code validation) as CON candidates. `/verify` step 4 now asks only about the human's own decisions.
- **Tag without its changelog**: devops tagged the gated commit, then wrote CHANGELOG.md and left it uncommitted. `/release` now commits the changelog, gates that commit, tags it with a clean tree.
- The 5-hour usage limit stopped the build once more; `--resume` continued.

## 2g. Shared UI helpers (branch `shared-ui`), 2027-01-02
The bakery had a copied repeat-submit guard, five copies of the focus-ring classes and four labelled-field wrappers; the copies drifted (the order form used `disabled`, the cancel form had no repeat-submit guard). Moved to `components/pending-submit.ts`, `focus-ring.ts` and `form-field.tsx`; all forms now behave the same. Template: conventions rule 5 says promote on the second use in the same slice, never copy; the builder searches before writing a helper; the code-reviewer treats a copy as a major.

## 2h. Fresh e2e data (branch `e2e-data`), 2027-01-02
The bakery order-form e2e tests relied on products already in `DATA_DIR`; with a fresh store 3 of 22 failed, and `reuseExistingServer: true` let a run hit the developer's server and data. Template `playwright.config.ts` (next-ts, `_web`) now creates a temp `DATA_DIR` per run, seeded from `e2e/fixtures/data/`, and always starts its own server; the testing rule says a test seeds what it needs and never depends on other tests, run order or the developer's data. Bakery: fixtures plus a random per-run staff password in the config; 22/22 pass with no env set.

## 3. Open
- **Cost**: run 4 halved the cost ($20 per CR of 12 items). Next levers if needed: fewer lead turns per slice (the lead's context is the largest), and a blocked tool call should not be retried by the lead itself.
- CR-001 in the bakery stays open (owner questions on CAP-closed-days, CON-4 erase job).
- Cursor runs the roles in one context (no subagents assumed); reviews should use a fresh chat. The guard hook is Claude Code only.
