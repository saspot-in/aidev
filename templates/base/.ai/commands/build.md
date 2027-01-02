# /build CR-### [CAP-…]

Goal: implement one approved CR, or one capability of it (a slice), through the team. Team guide: `.ai/agents/README.md`.

1. Refuse unless the CR has `status: approved` or `building`. Work on branch `cr/CR-###-<slug>` (create it from the current main branch if missing). Set `status: building`.
2. No slice given and the CR has several capabilities: build them one by one in the plan's order.
3. `architect`: slice plan with a brief per slice, and module specs (skip when `## Plan` already covers this slice). Slices are whole behaviours, not layers (`architect.md` step 3). Hand every later agent the slice's brief, not just the CR path. Relay only the decisions that need the human (`architect.md` step 6); record them. Internal design is the architect's.
4. `test-engineer`: failing tests for the slice. Commit `test(CR-###): <slice>`.
5. `builder`: make them pass with all gates green and set the `implemented:` flags (its role). Commit `feat(CR-###): <slice>`.
6. Run `/review`. On CHANGES REQUIRED: route each blocker and major to its owner (`builder`; `test-engineer` for wrong tests; `analyst` or `architect` for spec problems), commit `fix(CR-###): review round <n>`, review again. From round 2 on, reviewers check only the fix range and the previous round's findings (and anything the fix touched), not the whole slice. After 3 rounds without PASS, stop and ask the human.
7. Record plan, commits and review verdicts in the CR. Continue with `/verify CR-### [CAP-…]`.
