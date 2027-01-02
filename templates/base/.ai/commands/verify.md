# /verify CR-### [CAP-…]

Goal: prove the slice or the whole CR is done, then close the CR when nothing is left.

1. Gates, all must pass: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run check`, `npm run check:security` (plus stack extras such as `contract:check`).
2. The latest `/review` round for this slice is PASS, every reviewer `node scripts/review-plan.mjs <range>` lists for the slice's range has a PASS in the CR's `## Review`, and no code changed after it (else run `/review` again).
3. `pm` writes the summary: what now works by acceptance criterion, how to see it, what is left. Record gate results, trace line and summary in the CR's `## Verification`.
4. Decisions the human made during the work (answers, choices between options) that limit future work and have no `CON-#` yet: list them and ask whether each becomes a `CON-#` line or non-goal; `analyst` adds the confirmed ones. Implementation practice (validation details, fallbacks, internal structure) stays in code and the plan: do not ask about it.
5. Slice of a larger CR: keep `status: building` and name the next slice. Whole CR done and the human agrees: `status: closed`, move the CR to `archive/crs/`, merge the branch (ask before pushing). Scope or estimate changed: `npm run views:sow`.
