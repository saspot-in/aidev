# Review report format (all reviewers)

Severity:
- **blocker**: wrong behaviour against the spec, a security hole, data loss, a broken gate, an out-of-scope edit (e.g. the builder changed a test), a rule in `.ai/rules/` violated in a way that spreads (wrong dependency direction, business logic in a route or component).
- **major**: a rule or SOLID violation that makes the next change harder, missing error handling on an external call, an untested branch of business logic, an accessibility failure that blocks a user.
- **minor**: naming, small duplication, readability, a nicer idiom. Never blocks.

Report, exactly this shape:

```
verdict: PASS | CHANGES REQUIRED
scope: <git range reviewed>, <n> files

| # | severity | file:line | rule | problem | fix |
|---|---|---|---|---|---|
| 1 | blocker | src/features/x/api/service.ts:42 | solid.md D / CON-3 | … | … |
```

`rule` cites the source: a rule file and section, a spec ID, an OWASP/WCAG item. No finding without a source. No praise, no summary of what the code does. PASS means no blockers and no majors. Findings must be things the author can act on in this CR; anything larger goes under "follow-ups" after the table.
