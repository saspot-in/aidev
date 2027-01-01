# P-003 — M1: method + engine, text-only

> Implements P-002 §11 M1. P-002 is the design of record; this plan only fixes formats and build steps. Branch: `m1-method-engine`.

**Status:** active
**Created:** 2027-01-01

## 1. Done when

A fake customer brief goes into `inbox/` of a freshly generated project, and, driven through Claude Code with the generated commands:
1. `/ingest` turns it into a spec (present tense, IDs, acceptance criteria, at least one decision table) plus a CR; the brief moves to `archive/sources/`.
2. `adekit views sow` produces a SOW from the spec.
3. `/build` implements one capability with tests tagged by spec ID.
4. `adekit check` passes: spec lint, trace (every acceptance criterion and rule row has a passing-test tag), conformance (module dependencies match the spec), doctor (inbox empty).
5. Results recorded in §6. CI scaffolds every stack (plus `none`) and runs `adekit check`.

## 2. Formats (locked for M1)

### 2.1 Zones in a generated project

```
inbox/                  raw inputs; must be empty after /ingest
spec/                   current truth (P-002 §5.1)
changes/                open CRs: CR-###-slug.md (one per branch/PR)
archive/                sources/ crs/ deliverables/ sessions/   (append-only, never loaded by the agent)
views/                  generated deliverables (gitignored; `adekit views`)
.adekit/                policy.yml, team.yml
adekit.config.json      profile, stack, module roots, test globs
```

### 2.2 Spec files

Every spec file has frontmatter with `kind` (`index|product|capability|quality|architecture|data|module|operations`) and `status` (`draft|approved`). Module files add `depends_on: [MOD-…]`.

**Item IDs** (definition = first token of a list item as `**ID**`, or the first cell of a table row):

| ID | Defined in | Example |
|---|---|---|
| `CAP-<slug>` | `capabilities/<slug>.md` frontmatter `id` | `CAP-preorders` |
| `CAP-<slug>.AC<n>` | acceptance criterion (Given/When/Then) | `- **CAP-preorders.AC2** Given … when … then …` |
| `CAP-<slug>.R<n>` | decision-table row (first column `ID`) | `\| CAP-preorders.R3 \| … \|` |
| `NFR-<n>` | `quality.md` | `- **NFR-2** p95 API latency < 300 ms` |
| `CON-<n>` | any file; present-tense constraint, optional `(why: CR-###)` | `- **CON-4** Payments go through one adapter` |
| `MOD-<slug>` | `modules/<slug>.md` frontmatter `id` | `MOD-orders` |
| `ENT-<name>` | `data.md` | `- **ENT-Order** …` |

Any other occurrence of an ID is a reference and must resolve.

### 2.3 Test tags

A test verifies a spec item by carrying `@spec <ID>` in a comment or in its title (`it("… @spec CAP-preorders.AC2", …)`). Python: same tag in a comment or docstring.

### 2.4 CR file

`changes/CR-###-slug.md`: frontmatter `id`, `status` (`draft|approved|building|verifying|closed`), `tier` (`auto|brief|review`), `sources: [SRC-###]`. Sections: Summary, Spec diff (items added/changed/removed), Impact, Questions & answers, Plan, Verification. On close it moves to `archive/crs/`.

## 3. Engine (`adekit` CLI, in this repo: `src/engine/`)

| Command | M1 scope |
|---|---|
| `adekit check spec` | frontmatter present and valid; IDs well-formed and unique; references resolve; every spec file listed in `spec/index.md`; Mermaid fences start with a known diagram type; per-file line budget |
| `adekit check trace` | collect `@spec` tags from test files; every `AC`/`R` item of a capability with `implemented: true` has ≥ 1 tag (others are reported as not implemented); every tag resolves; coverage %. Passing is the test runner's job: CI runs both |
| `adekit check conformance` | TS stacks: imports between module roots (`@/features/<x>` or relative paths into another module) vs `depends_on` in `spec/modules/*.md`; code modules without a spec file and spec modules without code |
| `adekit doctor` | inbox empty; closed CRs not left in `changes/`; oversize spec files |
| `adekit check` | all of the above; non-zero exit on any error |
| `adekit views sow` | SOW markdown from product, capabilities (with ACs), quality, constraints, non-goals → `views/sow.md` |

Generated projects get `adekit` as a devDependency: `file:<checkout>` when created from a git checkout (internal testing, D24), a version range once published. Scripts: `check`, `views`.

## 4. Templates

- Base: new router `AGENTS.md` (→ `spec/index.md`, commands, rules), spec skeleton, `inbox/`, `changes/`, `archive/`, `.adekit/`, `adekit.config.json`. Old `.ai/map.md`, module-card template and plan/work/sync/analyze commands are removed; the token budget applies to `AGENTS.md` + `spec/index.md`.
- Commands in `.ai/commands/`: `ingest`, `change`, `build`, `verify`, `explain` (plus thin `.claude/` and `.cursor/` pointers).
- Core skills (always installed, written by us): `spec-writing` (IDs, present tense, one fact one place, decision tables, acceptance criteria), `test-tagging`, `cr-workflow`, `ingest`, `deliverables`. `caveman` becomes optional.
- New stack `none`: spec, engine and commands only; the architecture CR picks the stack.

## 5. Build order

1. Engine: parser + `check spec` + `check trace` + `doctor` with unit tests (node:test) on fixture specs.
2. `check conformance` + `views sow`.
3. Templates: base layout, router, commands, core skills, stack `none`; CLI wires the devDependency and scripts, core skills.
4. CI: add `none` to the matrix, run `npm run check` in every scaffolded project.
5. Validation run on a sample brief (`examples/briefs/`), results in §6.

## 6. Results

Validation run, 2027-01-01. Brief: `examples/briefs/bakery-preorders.md` (owner email, one internal contradiction, several gaps). Fresh `next-ts` project. The commands were run by Claude Code in the adekit repo session, following the generated `.ai/commands/*.md` files as written. The customer's answers and the approval were given by the same session playing the owner: this proves the mechanics, not the quality of questioning by a real agent with a real human. A run with a real user is still open (below).

| Done-when item | Result |
|---|---|
| 1 `/ingest` → spec + CR, brief archived | PASS. CR-001 (tier `review`: scope and personal data). 4 capabilities, 12 acceptance criteria, 9 decision-table rows (discount, pickup day), NFR-1/2, CON-1/2, 3 entities, 5 non-goals, glossary. The contradiction (loyalty 5%) and 9 gaps became 10 questions. Brief moved to `archive/sources/SRC-001-…`; inbox empty. `npm run check` PASS. |
| 2 SOW | PASS. `npm run views:sow` builds a 9-section SOW with estimate (9 days). |
| 3 `/build` one capability, tests tagged | PASS. CAP-preorders: 3 modules (preorders, catalog, closed-days), 24 vitest tests, all 5 ACs and 9 rows tagged. One decision the spec did not settle (storage) was asked during build and became CON-3. |
| 4 `adekit check` | PASS: trace 14/14, conformance 3 modules / 2 edges, doctor clean; typecheck, lint, build, check:libs pass. Negative checks in the same project: removing one tag → trace error at the row's line; removing a `depends_on` → conformance error at the import's line. |
| 5 CI | `none` stack added; every stack runs `npm run check` and `views:sow`. |

Defects found and fixed in this step:
- `/build` took a whole CR only; a CR with four capabilities needs slices. `/build` and `/verify` now take `[CAP-…]`; a CR closes when every capability is built.
- The SOW listed capabilities by file name, leaked `(why: CR-###)` pointers, summarised rules as a count, and printed template comments for empty sections. Now: product Scope order, no `why`, rule tables included, comments stripped.
- Trace said `0/0 … (100%)` before anything was built; now says nothing is implemented yet. "Verified" became "have tagged tests" (trace proves a test exists, not that it passes).
- Rules and the libs guide still described the old model (cards, `verified_by`, ADRs, `INV-#`). Rewritten to spec modules, `@spec` tags and `CON-#` through a CR.
- `next build` (Next 16) rewrote `tsconfig.json` in every fresh next-ts project. The template now ships Next's own format.

Known limits, left for later:
- Trace checks that a tag exists anywhere in a test file, not that the tagged test passes (`/verify` runs `npm test` separately). Next: read a test reporter's JSON so trace counts only passing tests.
- The CR's spec diff is written by hand. Next: `adekit diff` listing added, changed and removed IDs between two commits.
- Not yet tried with a real user answering the questions, with Cursor, or on the split stacks.

## Checklist

- [x] 1 engine core + tests (20 node:test cases: valid fixture + one case per rule)
- [x] 2 conformance + SOW view
- [x] 3 templates + CLI (all four stacks scaffold, install and pass `npm run check`; TS/Python stacks also typecheck/lint/test/build/contract:check)
- [x] 4 CI (`none` in the matrix; `npm run check` + `views:sow` in every scaffolded project)
- [x] 5 validation run recorded (§6)
