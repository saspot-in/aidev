# /verify CR-### [CAP-…]

Goal: prove the code matches the spec; close the CR once every capability in it is built.

1. Run `npm test` (and the stack's other checks) and `npm run check`. Both must pass.
2. Write `## Verification` in the CR: test result counts, the trace line (`x/y items verified`), conformance summary, any warnings and why they are acceptable.
3. Report to the user in plain terms: what now works (by acceptance criterion, not by file), how to see it (command or URL), anything left out.
4. Ask whether decisions made during the work should become `CON-#` lines or non-goals; add the confirmed ones (never invent them).
5. Slice of a larger CR: keep `status: building`, add this build to `## Verification`, and say what is left. Whole CR done, on the user's OK: set `status: closed` and move the CR to `archive/crs/`. If a deliverable changed (scope, estimate), regenerate it: `npm run views:sow`.
