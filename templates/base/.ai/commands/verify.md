# /verify CR-### [CAP-…]

Goal: prove the slice or the whole CR is done, then close the CR when nothing is left.

1. Gates, all must pass: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run check`, `npm run check:security` (plus stack extras such as `contract:check`).
2. The latest `/review` round for this slice is PASS and no code changed after it (else run `/review` again).
3. `pm` writes the summary: what now works by acceptance criterion, how to see it, what is left. Record gate results, trace line and summary in the CR's `## Verification`.
4. Ask the human whether decisions made during the work should become `CON-#` lines or non-goals; `analyst` adds the confirmed ones.
5. Slice of a larger CR: keep `status: building` and name the next slice. Whole CR done and the human agrees: `status: closed`, move the CR to `archive/crs/`, merge the branch (ask before pushing). Scope or estimate changed: `npm run views:sow`.
