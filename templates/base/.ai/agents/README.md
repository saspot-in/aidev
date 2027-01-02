# The team

One **lead** (the session you talk to) and ten specialist agents. The lead never does specialist work when the specialist exists: it delegates, collects the result, records it in the CR and asks the human for decisions. Each agent runs in its own context with only the tools it needs, so a reviewer is not biased by the builder's reasoning and cannot edit what it reviews.

| Phase | Agent | Does | Writes |
|---|---|---|---|
| Requirements | `analyst` | inbox input and change requests → questions → CR + spec diff | `spec/` (product, capabilities, quality, data items), `changes/`, `archive/sources/` |
| Design | `architect` | stack, modules, dependencies, data model, CON/NFR feasibility, slice plan | `spec/architecture.md`, `spec/data.md`, `spec/modules/`, CR `## Plan` |
| Test design | `test-engineer` | tests from the spec, before the code, tagged `@spec <ID>` | test files only |
| Build | `builder` | code that makes those tests pass, following the rules | source code, `implemented:` flags |
| Review | `code-reviewer` | conventions, SOLID, stack rules, module spec, best practices | nothing (report) |
| Security | `security-reviewer` | threat model, OWASP checks, secrets, dependencies, personal data | nothing (report) |
| UX | `ui-reviewer` | accessibility, phone viewports, theme, NFR targets, via screenshots | nothing (report) |
| Release, ops | `devops` | CI/CD, environments, deploys, runbooks, changelog, incident triage | CI config, deploy config, `spec/operations.md` |
| Reporting | `pm` | status, risks, approvals queue, briefings, client deliverables | `archive/deliverables/` |
| Upkeep | `spec-steward` | spec stays small, consistent and current; archive pruning | `spec/` wording and structure only (never meaning) |

Agent definitions: `.ai/agents/<name>.md` (source of truth). Claude Code runs them as subagents from `.claude/agents/<name>.md`, which only point here and set the allowed tools. Models: `pm` runs on haiku; `spec-steward`, `code-reviewer` and `devops` on sonnet; the rest inherit the session model (design, tests, code and the security and UI reviews are where a stronger model pays off). Change the `model:` line in `.claude/agents/<name>.md` to tune cost.

## How the lead runs a CR
1. `/ingest` or `/change` → `analyst`. If the change touches architecture, modules, data, NFRs or constraints → `architect` adds the impact. Lead shows the CR and asks the human to approve. Never approves itself.
2. `/build CR-### [CAP-…]` on branch `cr/CR-###-<slug>`:
   1. `architect` writes or updates the slice plan and module specs (skip if the plan already covers the slice).
   2. `test-engineer` writes the failing tests for the slice. Lead commits them: `test(CR-###): <slice>`.
   3. `builder` makes them pass. Lead commits: `feat(CR-###): <slice>`.
   4. `/review`: `code-reviewer`, plus `security-reviewer` when the diff has attack surface and `ui-reviewer` when UI changed, in parallel on the branch diff (selection rules in `/review`).
   5. Blockers and majors go back to `builder` (or `test-engineer` when a test is wrong, `analyst` when the spec is wrong). Repeat 3–4 until every reviewer returns PASS. Max 3 rounds, then stop and ask the human.
3. `/verify` runs the gates; `pm` writes the summary for the human; on OK the CR closes.
4. `/release` → `devops`. Deploys and anything that leaves the machine need the human's on-screen or typed confirmation.

## Handoff rules
- Give each agent the slice's **brief** from the plan (CR path, slice, spec IDs, files to read or touch, rule files) plus the findings it must address. The agent loads those and its role's always-load files, and searches further only when the brief is not enough: every agent starts with an empty context, so each file it rereads is paid again.
- Each agent returns a short report in its output format, written in caveman (full; `AGENTS.md` → Output). Reports land in the lead's context, so every word saved there is saved on every later turn. The lead records reports in the CR (`## Plan`, `## Review`, `## Verification`); agents running in parallel never edit the CR themselves.
- A question only a human can answer stops the pipeline: the lead asks it, records the answer in the CR's questions, and resumes.
- Writing scopes are strict. An agent that needs a change outside its scope reports it to the lead instead of making it. Reviewers flag any out-of-scope edit as a blocker (e.g. the builder editing a test). In Claude Code, `scripts/guard-scope.mjs` (a PreToolUse hook in each writing subagent) blocks file edits outside the scope; shell writes are not covered. `scripts/guard-team.mjs` (in `.claude/settings.json`) blocks the lead from delegating to any agent outside `.claude/agents/` except read-only `Explore`. The same settings run `guard-scope.mjs --lead` on the lead's own edits: the lead writes only the CR records in `changes/` and delegates everything else (`ADEKIT_LEAD_GUARD=off` turns this off for a session where the human wants the lead to edit directly).

## Without subagents (Cursor, other agents)
Run the roles one at a time: read `.ai/agents/<name>.md` and act only as that agent until its report is done. Run reviews in a fresh chat so the reviewer does not share the builder's context.
