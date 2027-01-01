# /build CR-###

Goal: implement exactly one approved CR, from the spec only. Skills: `adekit-test-tagging`, plus stack rules and matching skills.

1. Read the CR. Refuse if `status` is not `approved`: ask the user to approve it first.
2. Load the spec items the CR lists, the modules they live in, and `.ai/rules/conventions.md` + `solid.md` + the task's rules. Nothing else unless the index sends you there.
3. Write the plan into the CR (`## Plan`): modules and files, in order. New module: create `spec/modules/<slug>.md` from `.ai/templates/module.md` and add it to `spec/index.md`; keep `depends_on` exact.
4. Set the CR `status: building`. Implement. Every acceptance criterion and decision-table row you implement gets a test tagged `@spec <ID>` (see `adekit-test-tagging`).
5. No scope expansion: if the work needs a spec change the CR does not contain, stop and tell the user (it becomes a `/change`).
6. Set `implemented: true` on each capability and module you completed.
7. Run the stack checks (`npm run typecheck`, `lint`, `test`) and `npm run check`. Fix until green, then continue with `/verify CR-###`.
