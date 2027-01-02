---
name: adekit-spec
description: Write and edit the adekit spec (spec/*.md) - present-tense current truth with item IDs, acceptance criteria, decision tables, constraints, Mermaid diagrams. Use whenever creating or changing anything under spec/, during /ingest, /change, /build or /compact.
license: MIT
---

# Writing the spec

The spec is the product. People read it instead of code, and code is built and tested from it. Write it so a business person, an architect and a tester can each find their answer in under a minute.

## Principles
1. **Present tense, current truth.** "Orders close at 18:00." Not "we decided", "will", "was changed". History belongs in the CR, which is archived.
2. **One fact, one place.** Define an item once; everywhere else, reference its ID. Never copy a rule into a second file.
3. **Measurable or testable.** "p95 < 300 ms", "rejected with message X". Never "fast", "user-friendly", "secure".
4. **No invention.** Anything not confirmed by the customer or the team is an open question in the CR, not a spec line.
5. **Small files.** Over ~400 lines: split the capability or run /compact.

## File kinds (frontmatter `kind`, `status: draft|approved`)
| File | Kind | Holds |
|---|---|---|
| `spec/index.md` | index | one line per file and per capability/module saying what it holds (≤ 140 chars, no item IDs or change history); always loaded, keep short |
| `spec/product.md` | product | Purpose, Users, Scope (one line per CAP), Non-goals, Glossary, Constraints, Assumptions |
| `spec/capabilities/<slug>.md` | capability | `id: CAP-<slug>`, `implemented`, `estimate_days`; summary, acceptance criteria, rules, flow |
| `spec/modules/<slug>.md` | module | `id: MOD-<slug>`, `depends_on: [MOD-…]`, `implemented`; responsibility, interface, logic, invariants |
| `spec/quality.md` | quality | `NFR-#` |
| `spec/architecture.md` | architecture | context + container diagrams, stack, integrations |
| `spec/data.md` | data | `ENT-Name` entities, ERD |
| `spec/operations.md` | operations | environments, pipeline, monitoring, runbooks |

Templates: `.ai/templates/capability.md`, `.ai/templates/module.md`.

## Item IDs
An item is **defined** when its ID is the first thing in a list item in bold (`- **NFR-2** …`) or the first cell of a table row (`| CAP-x.R3 | … |`). Any other mention is a **reference** and must resolve (`npm run check`).

| ID | Where | Example |
|---|---|---|
| `CAP-<slug>.AC<n>` | acceptance criterion in its capability file | `- **CAP-preorders.AC2** Given it is after 18:00, when a customer submits, then the order is rejected with the next opening time.` |
| `CAP-<slug>.R<n>` | decision-table row in its capability file | `\| CAP-preorders.R3 \| 6+ items \| member \| 15% \|` |
| `NFR-<n>` | quality.md | `- **NFR-2** Order page interactive in < 2 s on 4G` |
| `CON-<n>` | the file it constrains most | `- **CON-4** All payments go through MOD-payments (why: CR-012)` |
| `ENT-<Name>` | data.md | `- **ENT-Order** id, items, pickupDate, status; owned by MOD-orders` |

A new ID takes the next free number: grep every defined ID of that kind in `spec/` (e.g. `**CON-`) first; an ID written only in an HTML comment is invisible to `npm run check` and does not reserve it. Numbers are never reused: after deleting `CAP-x.AC2`, the next one is still AC3 or higher. To split an existing row or criterion without renumbering, add one lowercase letter: `CAP-x.R8a`, `CAP-x.R8b`.

## Acceptance criteria
`Given <context>, when <action>, then <observable result>.` One behaviour per criterion. The "then" is something a test can assert: a state, a message, a status code, an event. Cover the failure paths (invalid input, not allowed, limit reached) as their own criteria.

## Decision tables (business rules)
Use a table whenever the outcome depends on conditions. One row per case, first column `ID`, condition columns, then outcome columns. Cover every combination that matters, including "otherwise". Each row becomes one test.

| ID | Items | Customer | Discount |
|---|---|---|---|
| CAP-preorders.R1 | 1–5 | any | 0% |
| CAP-preorders.R2 | 6+ | guest | 10% |
| CAP-preorders.R3 | 6+ | member | 15% |

## Constraints and decisions
Every decision that limits future work becomes a `CON-#` line in present tense with `(why: CR-###)`. Rejected alternatives become Non-goals ("No delivery; pickup only."). This stops the agent from re-proposing them.

## Diagrams
Mermaid only (renders on GitHub and in the studio): `flowchart` for logic, `sequenceDiagram` for flows between modules or systems, `erDiagram` for data, `C4Context`/`C4Container` or `flowchart` for architecture. Put IDs in node labels when a node is a rule or criterion so the studio can highlight it. Keep diagrams under ~25 nodes; split otherwise.

## Before you finish
`npm run check` shows no spec errors, and `spec/index.md` lists every file you added.
