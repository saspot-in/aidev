// Build-breaking token budget: AGENTS.md + spec/index.md <= 2000 tokens (always loaded every session).
// js-tiktoken o200k_base is an approximation of Claude's tokenizer; MARGIN keeps us conservative.
import { readFileSync } from "node:fs";
import { getEncoding } from "js-tiktoken";

const BUDGET = 2000;
const MARGIN = 1.15;
const INDEX_TARGET = 800;
const files = ["AGENTS.md", "spec/index.md"];

const enc = getEncoding("o200k_base");
let total = 0;
for (const f of files) {
  const n = enc.encode(readFileSync(f, "utf8")).length;
  const adj = Math.ceil(n * MARGIN);
  total += adj;
  console.log(`${f.padEnd(14)} raw ${String(n).padStart(5)}  adj ${String(adj).padStart(5)}`);
  if (f === "spec/index.md" && adj > INDEX_TARGET) console.warn(`  warn: spec/index.md over ~${INDEX_TARGET} tokens: keep one line per item, move detail into the files`);
}
console.log(`total adj ${total} / ${BUDGET} (margin x${MARGIN})`);
if (total > BUDGET) {
  console.error("FAIL: token budget exceeded");
  process.exit(1);
}
