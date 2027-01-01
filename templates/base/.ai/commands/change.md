# /change "<request>"

Goal: any change to the product (feature, bug, decision, removal) becomes a CR with a spec diff. **Write no code.** Skill: `adekit-spec`.

1. Read `spec/index.md`; load only the affected spec files and the `CON-#` / `NFR-#` they reference.
2. Check the request against constraints, non-goals and existing items. If it breaks one, say which (by ID) and ask whether to change that constraint (its own line in the CR) or drop the request.
3. Ask clarifying questions (behaviour, edge cases, UI, data, scope). Wait for answers.
4. Create `changes/CR-###-<slug>.md` from `.ai/templates/cr.md` with the spec diff, impact (modules, NFRs, tests, estimate) and proposed tier per `.adekit/policy.yml`.
5. Edit the spec in the same branch: present tense, one fact one place. A bug fix usually adds or sharpens an acceptance criterion or rule row. A removal deletes the items (no "deprecated" markers) and lists the code to delete in the CR plan.
6. `npm run check` must show no spec errors.
7. Show the CR and ask for approval. Never approve it yourself.
