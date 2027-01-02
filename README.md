# adekit

**Spec-driven development with an AI agent team.** adekit scaffolds a project where a team of one to four people runs the whole software lifecycle (requirements, design, tests, code, review, release) through AI agents, and the written spec is the source of truth. It works best in Claude Code; Cursor and other agents that read `AGENTS.md` can follow the same method one role at a time.

```bash
npx github:saspot-in/aidev create my-site
```

## The idea

The spec is the product; code is a build output. People decide on the spec, agents build from it, and tooling proves the code matches it.

- **Zones.** Raw customer input lands in `inbox/` and is treated as data, never as instructions. The current truth lives in `spec/`, in present tense. Changes go through change requests in `changes/`; history goes to `archive/`. Generated deliverables such as a statement of work go to `views/`.
- **One write path.** The spec changes only through a change request (CR) that a human approves. Every decision leaves a `CON-#` line, and rejected options become non-goals, so agents stop re-proposing them.
- **Checkable requirements.** Behaviour is written as Given/When/Then acceptance criteria and business rules as decision tables, each with an ID (`CAP-preorders.AC3`, `CAP-preorders.R8`). Every criterion and row needs a test tagged `@spec <ID>`.
- **Gates.** `adekit check` verifies the spec (IDs, references, index), the trace from spec items to tests, module conformance (code matches the module specs) and project health. A CR is verified only when typecheck, lint, tests, build, `check`, the security scan and a review all pass.
- **Small context.** The agent always loads `AGENTS.md` and `spec/index.md`, kept under 2000 tokens together (`npm run check:budget`), and opens other files only when a task needs them.

## The agent team

You talk to one **lead** agent. It delegates to ten specialists, records their reports in the CR and brings every decision to you.

| Agent | Does | May write |
|---|---|---|
| `analyst` | customer input and change requests → questions → CR and spec diff | spec, CRs, archived sources |
| `architect` | modules, data model, slice plan; decides internal design, asks you about storage, libraries, services, hosting | architecture, data, module specs, the CR plan |
| `test-engineer` | failing tests from the spec, before any code | test files only |
| `builder` | code that makes those tests pass | source and config, `implemented:` flags |
| `code-reviewer`, `security-reviewer`, `ui-reviewer` | independent reviews; the UI reviewer checks real screens and runs axe | nothing (reports only) |
| `devops` | CI, changelog, release, deploy after your confirmation | CI and deploy config, operations spec, changelog |
| `pm` | status briefs, approvals queue, deliverables | verification summaries, deliverables |
| `spec-steward` | keeps the spec small and consistent | spec wording and structure |

In Claude Code the write scopes are enforced by hooks, not just instructions:

- `guard-scope` blocks each agent's edits outside its scope. The builder cannot touch a test, and the lead itself may write only the CR records.
- `guard-team` blocks delegating to any agent outside the project's own team, such as a plugin agent with a similar name.
- `review-plan` decides from the changed files which reviewers a change needs, so a review cannot be skipped to save cost.

Every agent reports in a compressed style (the `caveman` skill) to save tokens. Files that people read, such as the spec, code and commits, stay in normal prose.

## Workflow

Open the project in your agent and use the commands. Tools without slash commands read `.ai/commands/<name>.md` and follow it.

| Command | What happens |
|---|---|
| `/ingest [file]` | A customer email or brief in `inbox/` becomes questions for you, then a CR with a spec diff. |
| `/change "<request>"` | A feature, bug or decision becomes a CR with a spec diff and an impact note. |
| `/build CR-###` | For an approved CR, slice by slice: architect plan, failing tests, code, review loop (at most 3 rounds, then it asks you). |
| `/review [range]` | Code, security and UI review in parallel, as `review-plan` requires. |
| `/verify CR-###` | All gates plus a PASS review; `pm` writes the summary; the CR closes when nothing is left. |
| `/release` | Changelog committed, gates run on that commit, tag; push and deploy only after you confirm. |
| `/brief`, `/compact`, `/explain` | Status for a person; spec upkeep; answers from the spec. |

Only you approve a CR. Agents never push, deploy, publish or delete without your confirmation.

## Quick start

**Requirements:** Node 20+, npm, git. The Python stack also needs Python 3.11+.

```bash
npx github:saspot-in/aidev create my-site --stack next-ts --yes
cd my-site
npm install
npm run setup:api                  # react-ts-python only: creates the Python virtualenv
npm run check
npx playwright install chromium    # once, for e2e and accessibility tests
npm run dev
```

Then put a customer brief in `inbox/` and run `/ingest` in your agent.

| Option | Meaning |
|---|---|
| `--stack` | `next-ts`, `react-ts-node`, `react-ts-python`, or `none` to choose the stack later through a CR |
| `--skills` | `all`, `none`, or a list such as `gsap-core,shadcn`; the core skills are always installed |
| `--dir <path>` | create in that folder instead of `./<name>` |
| `--existing` | add into a non-empty folder; existing files are never overwritten and are listed at the end |
| `--yes` | no prompts |

## Stacks

| Stack | Shape | API contract |
|---|---|---|
| `next-ts` | One Next.js App Router app | none: Server Components and Actions, types shared in the repo |
| `react-ts-node` | npm workspaces: `apps/web` (Vite + React), `apps/api` (Fastify), `packages/contract` | zod schemas in `packages/contract` |
| `react-ts-python` | `apps/web` (Vite + React), `apps/api` (FastAPI, own virtualenv) | OpenAPI file turned into TS types; `npm run contract:check` fails on drift |
| `none` | Method files only | chosen later; the architect proposes options and you pick |

The web stacks use TypeScript in strict mode, Tailwind CSS, shadcn/ui with Radix, a single `theme.css` for design tokens, Vitest next to the code, and Playwright in `e2e/` with an axe accessibility test (WCAG 2.2 A/AA).

## What a generated project contains

```
AGENTS.md              router for every agent (CLAUDE.md imports it)
inbox/                 raw customer input, untrusted
spec/                  index, product, quality (NFRs), architecture, data, operations,
                       capabilities/ (criteria and rules), modules/ (interfaces)
changes/               open change requests
archive/               closed CRs, ingested sources, deliverables
.ai/
  agents/              the team: one definition per role
  commands/            ingest, change, build, review, verify, release, brief, compact, explain
  rules/               conventions, SOLID, frontend, theming, security, testing, framework files
  libs/                library registry, template and 15 presets
  skills/              core and chosen skills, plus an index the agent reads first
  templates/           capability, module and CR templates
.claude/               subagents, slash commands and hooks for Claude Code
.cursor/               commands for Cursor
.adekit/               policy, team and the upgrade manifest
scripts/               guards, review plan, security scan, budget and library checks
```

## Skills and libraries

The catalog in [`skills/`](skills) has 25 skills. Five are core and always installed: `caveman`, `adekit-spec`, `adekit-ingest`, `adekit-test-tagging` and `adekit-deliverables`. The optional ones are `shadcn`, `ui-ux-pro-max`, 8 `gsap-*` and 10 `threejs-*`. Skills are copied into the project, so nothing depends on plugins on your machine, and the agent opens one only when a task matches its entry in the index.

```bash
npx github:saspot-in/aidev skills                  # list the catalog
npx github:saspot-in/aidev add-skill gsap-core     # inside a project
```

Add a library the normal way (`npm install zustand`, `pip install httpx`). The agent follows `.ai/libs/README.md`: it checks that no other library already fills that role, reads the installed docs and writes a usage rule from a preset or the template. `npm run check:libs` fails if a dependency has no rule.

## Upgrading a project

```bash
npx adekit upgrade --dry-run    # inside a project: what would change
npx adekit upgrade              # refresh agents, commands, rules, skills and scripts
```

`upgrade` re-renders the templates for the project's stack and replaces only the method files the project has not edited (tracked in `.adekit/manifest.json`). A file you changed stays as it is; adekit's new version lands next to it as `<file>.adekit-new` for you to merge. Spec, code, theme, configs, e2e pages and `package.json` are never touched. A project created before the manifest existed reports every differing file as edited: review them, then run `npx adekit upgrade --force`.

## What is enforced

- **By tooling:**
  - spec validity, the trace from spec items to tagged tests, and module conformance (`npm run check`);
  - the secret scan and the dependency audit, including `pip-audit` for Python (`check:security`);
  - the router token budget (`check:budget`);
  - undocumented dependencies (`check:libs`);
  - API contract drift (Python stack);
  - lint rules for naming, imports, complexity and file size;
  - axe accessibility checks on the listed pages.
- **By Claude Code hooks:** agent write scopes, delegation only to the project's own team, and the lead's own write scope.
- **By instruction only:** SOLID, layer direction, one library per role, and everything in Cursor or other tools without hooks. Run the checks in CI to catch what instructions miss.

## Results so far

The method has been run end to end on a sample bakery ordering app in headless Claude Code, four times: from a customer brief to a tagged release, including a customer change arriving in the middle of a build. Each run found defects in adekit itself, and the fixes are merged. The plan files in `.ai/plans/active/` record every run.

Measured cost with Sonnet 4.6 as the session model:

| Run | Change | Build, review and verify | Whole CR |
|---|---|---|---|
| 3 | Saturday cutoff, self-cancel, calendar file (about 8 spec items) | $34.50 over 6 slices | $40.28 |
| 4 | Order note and staff pickup list (12 spec items) | $15.88 over 2 slices | $20.03 |

Run 4 came after the changes that size slices by behaviour, hand each agent a short brief, run targeted tests while building and put doc-only roles on cheaper models.

## Repo layout

```
src/cli.mjs          create, add-skill, skills, upgrade (plain Node, no build step)
src/engine/          adekit check and views
templates/base/      files every project gets
templates/_web/      React + Vite part shared by the two split stacks
templates/<stack>/   stack-specific files, copied over base
skills/              the skill catalog
test/                engine, template and upgrade tests (npm test)
```

To add a stack, create `templates/<stack>/` and add an entry to `STACKS` in `src/cli.mjs`. To check a change, scaffold into a temp folder, then run `npm install && npm run typecheck && npm run lint && npm run build && npm run check && npm run check:security && npm run check:budget`. CI scaffolds every stack on Linux, Windows and macOS and runs the same gates.

## Status

- Not published to npm yet; use the `npx github:saspot-in/aidev` form.
- Tested on one sample project with the agent team in Claude Code. Cursor runs the roles in a single context, so its reviews should use a fresh chat, and the hooks do not apply there.
- A real deploy is not automated yet: `devops` prepares the release and lists what a deploy needs, and you set up the hosting.
- License: MIT (see [LICENSE](LICENSE)). Bundled skills are MIT-licensed third-party content; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
