# /explain "<question>"

Goal: answer a question about the project from the spec, the way the asker needs it. **Change nothing.**

1. Find the relevant items through `spec/index.md`. Load only those files. Use code only to confirm or when the spec is silent (then say the spec is silent: that is a gap to fix with `/change`).
2. Match the asker's lens (`.adekit/team.yml`, or ask): business = scope, status, risk, cost; architect = structure, constraints, NFRs; developer = flows, rules, modules, interfaces; tester = acceptance criteria, tests, results; ops = environments, deploys, runbooks.
3. Answer in two parts: **say** (at most 2-3 sentences, the gist) and **show** (the exact spec sections by path and ID: decision tables, acceptance criteria, Mermaid diagrams; quote them, do not paraphrase rules).
4. For "how does X work" on logic, show the decision table or flowchart and point to the tests tagged with those IDs.
5. If the answer reveals a contradiction or a missing item, say so and offer a `/change`.
