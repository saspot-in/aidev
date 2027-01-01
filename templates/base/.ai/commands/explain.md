# /explain "<question>"

Goal: answer a question about the project from the spec, the way the asker needs it. Change nothing. The lead answers itself; status questions go to `pm` (`/brief`).

1. Find the items through `spec/index.md`; load only those files. Use code only to confirm or when the spec is silent (then say so: that gap is a `/change`).
2. Match the asker's lens (`.adekit/team.yml`, or ask): business = scope, status, risk, cost; architect = structure, constraints, NFRs; developer = flows, rules, modules, interfaces; tester = criteria, tests, results; ops = environments, deploys, runbooks.
3. Answer in two parts: **say** (2-3 sentences) and **show** (exact spec sections by path and ID: tables, criteria, Mermaid diagrams, quoted, not paraphrased).
4. For logic questions show the decision table or flowchart and the tests tagged with those IDs.
5. A contradiction or missing item: say so and offer a `/change`.
