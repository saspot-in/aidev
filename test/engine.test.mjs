import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { loadConfig, readSpec } from "../src/engine/project.mjs";
import { checkSpec, checkTrace, doctor } from "../src/engine/checks.mjs";
import { checkConformance } from "../src/engine/conformance.mjs";
import { sow } from "../src/engine/views.mjs";

// A small valid project. Each test copies it, breaks one thing, and expects exactly that finding.
const FIXTURE = {
  "adekit.config.json": JSON.stringify({ moduleRoots: ["src/features"] }),
  "inbox/.gitkeep": "",
  "changes/CR-001-preorders.md": "---\nid: CR-001\nstatus: building\ntier: brief\n---\n# CR-001\n",
  "spec/index.md": "---\nkind: index\nstatus: approved\n---\n# Index\n- product.md\n- quality.md\n- capabilities/preorders.md\n- modules/orders.md\n- modules/catalog.md\n",
  "spec/product.md": "---\nkind: product\nstatus: approved\n---\n# Bakery preorders\n\n## Purpose\nCustomers reserve bread for next-day pickup.\n\n## Non-goals\n- Delivery.\n\n## Constraints\n- **CON-1** Orders close at 18:00 local time (why: CR-001)\n",
  "spec/quality.md": "---\nkind: quality\nstatus: approved\n---\n# Quality\n- **NFR-1** Order page loads in under 2 s on 4G\n",
  "spec/capabilities/preorders.md": [
    "---", "kind: capability", "status: approved", "id: CAP-preorders", "implemented: true", "estimate_days: 3", "---",
    "# Preorders", "", "A customer reserves items for pickup tomorrow. Respects CON-1 and NFR-1.", "",
    "## Acceptance criteria",
    "- **CAP-preorders.AC1** Given the shop is open, when a customer submits an order before 18:00, then it is confirmed for tomorrow.",
    "- **CAP-preorders.AC2** Given it is after 18:00, when a customer submits, then the order is rejected with the next opening time.",
    "", "## Rules", "| ID | Items | Discount |", "|---|---|---|", "| CAP-preorders.R1 | 1–5 | 0% |", "| CAP-preorders.R2 | 6+ | 10% |",
    "", "```mermaid", "flowchart LR", "  A[Submit] --> B{Before 18:00?}", "```", "",
  ].join("\n"),
  "spec/modules/orders.md": "---\nkind: module\nstatus: approved\nid: MOD-orders\ndepends_on: [MOD-catalog]\nimplemented: true\n---\n# Orders\nImplements CAP-preorders.\n",
  "spec/modules/catalog.md": "---\nkind: module\nstatus: approved\nid: MOD-catalog\nimplemented: true\n---\n# Catalog\n",
  "src/features/orders/index.ts": 'import { items } from "@/features/catalog";\nexport const order = () => items;\n',
  "src/features/catalog/index.ts": "export const items = [];\n",
  "src/features/orders/tests/orders.test.ts": [
    'it("confirms before cutoff @spec CAP-preorders.AC1", () => {});',
    "// @spec CAP-preorders.AC2",
    'it("discounts @spec CAP-preorders.R1, CAP-preorders.R2", () => {});',
  ].join("\n"),
};

function project(changes = {}) {
  const root = mkdtempSync(join(tmpdir(), "adekit-test-"));
  for (const [rel, content] of Object.entries({ ...FIXTURE, ...changes })) {
    if (content === null) continue;
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), content);
  }
  return root;
}

function all(root) {
  const spec = readSpec(root), config = loadConfig(root);
  return [...checkSpec(root, spec, config), ...checkTrace(root, spec, config), ...checkConformance(root, spec, config), ...doctor(root)];
}
const errors = (root) => all(root).filter((f) => f.level === "error");
const has = (root, re) => errors(root).some((f) => re.test(f.msg));

test("valid fixture passes every check", (t) => {
  const root = project();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.deepEqual(errors(root), []);
  const trace = checkTrace(root, readSpec(root), loadConfig(root)).find((f) => f.msg.startsWith("trace:"));
  assert.match(trace.msg, /4\/4 .*\(100%\)/);
});

const cases = [
  ["references inside HTML comments are ignored, real ones are not", { "spec/quality.md": "---\nkind: quality\nstatus: approved\n---\n# Q\n<!-- e.g. - **NFR-7** see CON-9\n     and ENT-Foo -->\n- **NFR-1** a <!-- NFR-8 --> see NFR-5\n" }, /NFR-5 is referenced but never defined/],
  ["duplicate ID", { "spec/quality.md": "---\nkind: quality\nstatus: approved\n---\n# Q\n- **NFR-1** a\n- **NFR-1** b\n" }, /NFR-1 is defined more than once/],
  ["undefined reference", { "spec/quality.md": "---\nkind: quality\nstatus: approved\n---\n# Q\n- **NFR-1** see NFR-9\n" }, /NFR-9 is referenced but never defined/],
  ["file missing from index", { "spec/data.md": "---\nkind: data\nstatus: draft\n---\n# Data\n" }, /not listed in spec\/index\.md/],
  ["missing frontmatter", { "spec/quality.md": "# Q\n" }, /missing frontmatter/],
  ["bad kind", { "spec/quality.md": "---\nkind: qualities\nstatus: approved\n---\n# Q\n- **NFR-1** a\n" }, /kind must be one of/],
  ["capability id must match file", { "spec/capabilities/preorders.md": FIXTURE["spec/capabilities/preorders.md"].replace("id: CAP-preorders", "id: CAP-orders") }, /id must be CAP-preorders/],
  ["AC defined outside its capability", { "spec/quality.md": "---\nkind: quality\nstatus: approved\n---\n# Q\n- **NFR-1** a\n- **CAP-preorders.AC9** stray\n" }, /must be defined in spec\/capabilities\/preorders\.md/],
  ["bad mermaid", { "spec/capabilities/preorders.md": FIXTURE["spec/capabilities/preorders.md"].replace("flowchart LR", "A --> B") }, /mermaid block must start with a diagram type/],
  ["untagged acceptance criterion", { "src/features/orders/tests/orders.test.ts": 'it("x @spec CAP-preorders.AC1 CAP-preorders.R1 CAP-preorders.R2", () => {});' }, /CAP-preorders\.AC2 has no test tagged/],
  ["split rule row (R2a) is an item that needs its own test", { "spec/capabilities/preorders.md": FIXTURE["spec/capabilities/preorders.md"].replace("| CAP-preorders.R2 | 6+ | 10% |", "| CAP-preorders.R2 | 6+ | 10% |\n| CAP-preorders.R2a | 6+ | 12% |") }, /CAP-preorders\.R2a has no test tagged/],
  ["tag to unknown item", { "src/features/catalog/catalog.test.ts": "// @spec CAP-preorders.AC7" }, /@spec CAP-preorders\.AC7 does not exist/],
  ["undeclared module dependency", { "src/features/catalog/index.ts": 'import { order } from "../orders";\nexport const items = [];\n' }, /MOD-catalog imports MOD-orders/],
  ["code module without spec", { "src/features/payments/index.ts": "export {};\n" }, /code module "payments" has no spec/],
  ["inbox not empty", { "inbox/brief.pdf": "x" }, /not ingested yet: brief\.pdf/],
  ["closed CR left in changes/", { "changes/CR-001-preorders.md": "---\nid: CR-001\nstatus: closed\ntier: brief\n---\n" }, /closed CR must move to archive/],
];
for (const [name, change, expected] of cases) {
  test(`detects: ${name}`, (t) => {
    const root = project(change);
    t.after(() => rmSync(root, { recursive: true, force: true }));
    assert.ok(has(root, expected), `expected ${expected}, got:\n${errors(root).map((e) => e.msg).join("\n")}`);
  });
}

test("warns on a long spec/index.md line", (t) => {
  const root = project({ "spec/index.md": FIXTURE["spec/index.md"] + "- capabilities/preorders.md: CAP-preorders: " + "ordering detail ".repeat(12) + "\n" });
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.ok(all(root).some((f) => f.level === "warn" && /index line is \d+ chars > 140/.test(f.msg)));
});

test("IDs inside HTML comments are neither definitions nor references", (t) => {
  const root = project({ "spec/quality.md": "---\nkind: quality\nstatus: approved\n---\n# Q\n<!-- - **NFR-7** example\n  CON-9 -->\n- **NFR-1** a <!-- NFR-8 -->\n" });
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.deepEqual(errors(root), []);
  assert.ok(!readSpec(root).defs.has("NFR-7"));
});

test("capability not implemented yet is reported, not failed", (t) => {
  const root = project({
    "spec/capabilities/preorders.md": FIXTURE["spec/capabilities/preorders.md"].replace("implemented: true", "implemented: false"),
    "src/features/orders/tests/orders.test.ts": "// no tags yet",
  });
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.deepEqual(errors(root), []);
  assert.ok(checkTrace(root, readSpec(root), loadConfig(root)).some((f) => /not implemented yet: CAP-preorders \(4 items\)/.test(f.msg)));
});

test("SOW view is built from the spec", (t) => {
  const root = project();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const doc = sow(root);
  assert.match(doc, /^# Statement of Work: Bakery preorders/);
  assert.match(doc, /Customers reserve bread for next-day pickup\./);
  assert.match(doc, /### 2\.1 Preorders \(`CAP-preorders`\)/);
  assert.match(doc, /\*\*CAP-preorders\.AC2\*\*/);
  assert.match(doc, /Business rules:\n\n\| ID \| Items \| Discount \|[\s\S]*\| CAP-preorders\.R2 \| 6\+ \| 10% \|/);
  assert.doesNotMatch(doc, /\(why:/, "internal decision pointers stay out of deliverables");
  assert.match(doc, /\*\*NFR-1\*\*/);
  assert.match(doc, /\*\*CON-1\*\* Orders close at 18:00/);
  assert.match(doc, /## 5\. Out of scope\n\n- Delivery\./);
  const numbers = [...doc.matchAll(/^## (\d+)\./gm)].map((m) => Number(m[1]));
  assert.deepEqual(numbers, numbers.map((_, i) => i + 1), "sections are numbered without gaps");
  assert.match(doc, /\| \*\*Total\*\* \| \*\*3\*\* \|/);
});

test("SOW follows the product scope order and leaves template comments out", (t) => {
  const cap = (slug) => `---\nkind: capability\nstatus: draft\nid: CAP-${slug}\nimplemented: false\n---\n# ${slug}\n\n<!-- guidance -->\n\nDoes ${slug}.\n`;
  const root = project({
    "spec/product.md": "---\nkind: product\nstatus: draft\n---\n# Shop\n\n## Purpose\nSells.\n\n## Scope\n- CAP-zeta: first\n- CAP-alpha: second\n\n## Non-goals\n<!-- Rejected options. -->\n",
    "spec/capabilities/alpha.md": cap("alpha"),
    "spec/capabilities/zeta.md": cap("zeta"),
  });
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const doc = sow(root);
  const order = [...doc.matchAll(/^### \d+\.\d+ (\S+)/gm)].map((m) => m[1]);
  assert.deepEqual(order, ["zeta", "alpha", "Preorders"]);
  assert.match(doc, /Does zeta\./);
  assert.doesNotMatch(doc, /<!--|guidance|Rejected options/);
  assert.match(doc, /Out of scope\n\n_None listed\._/);
});
