---
name: adekit-test-tagging
description: Tag tests with the spec items they verify (@spec CAP-x.AC1) so adekit check trace can prove every acceptance criterion and decision-table row is tested. Use whenever writing or changing tests in an adekit project, during /build.
license: MIT
---

# Tagging tests with spec IDs

`npm run check` fails when an implemented capability has an acceptance criterion or rule row without a tagged test. Tags are how people trust code they never read.

## Rules
- One test per acceptance criterion and one per decision-table row, at least. Put `@spec <ID>` in the test title or in a comment directly above it. Several IDs: `@spec CAP-x.R1, CAP-x.R2`.
- The test asserts the criterion's "then" literally: same values, same message, same status.
- A rule row's test uses exactly the row's conditions and checks exactly its outcome. Table-driven tests are fine: one case per row, each carrying its ID.
- Tag only what the test really verifies. A smoke test that merely renders a page does not verify AC3.
- When a criterion changes, update its test in the same CR. When an item is deleted, delete or retag its tests (check fails on tags that point to nothing).
- Cross-module behaviour goes in `e2e/` and is tagged the same way.

## Examples
```ts
// TypeScript (Vitest / Playwright)
it("rejects orders after 18:00 with the next opening time @spec CAP-preorders.AC2", () => { … });

test.each([
  ["CAP-preorders.R1", 3, "guest", 0],
  ["CAP-preorders.R2", 6, "guest", 10],
  ["CAP-preorders.R3", 6, "member", 15],
])("discount %s", (id, items, customer, pct) => { … }); // @spec CAP-preorders.R1, CAP-preorders.R2, CAP-preorders.R3
```

```python
# Python (pytest)
def test_rejects_after_cutoff():  # @spec CAP-preorders.AC2
    ...
```

After tagging, `npm run check` reports `trace: x/y items of implemented capabilities have tagged tests`. Tests must also pass (`npm test`); trace only proves they exist.
