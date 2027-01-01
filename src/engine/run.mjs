// CLI entry for `adekit check [spec|trace|conformance|all]` and `adekit doctor`.
import { loadConfig, readSpec } from "./project.mjs";
import { checkSpec, checkTrace, doctor } from "./checks.mjs";

const ORDER = { error: 0, warn: 1, info: 2 };
const MARK = { error: "✗", warn: "!", info: "·" };

export function format(findings) {
  return findings
    .slice()
    .sort((a, b) => ORDER[a.level] - ORDER[b.level] || a.file.localeCompare(b.file) || a.line - b.line)
    .map((f) => `${MARK[f.level]} ${f.file}${f.line ? `:${f.line}` : ""}  ${f.msg}`)
    .join("\n");
}

export async function runChecks(root, which = "all", { quiet = false } = {}) {
  const config = loadConfig(root);
  const spec = readSpec(root);
  const all = which === "all";
  const sections = [];
  if (all || which === "spec") sections.push(["spec", checkSpec(root, spec, config)]);
  if (all || which === "trace") sections.push(["trace", checkTrace(root, spec, config)]);
  if (all || which === "conformance") {
    const { checkConformance } = await import("./conformance.mjs");
    sections.push(["conformance", checkConformance(root, spec, config)]);
  }
  if (all || which === "doctor") sections.push(["doctor", doctor(root)]);
  if (!sections.length) throw new Error(`unknown check "${which}". use: spec | trace | conformance | doctor | all`);

  let errors = 0, warnings = 0;
  for (const [name, findings] of sections) {
    const e = findings.filter((f) => f.level === "error").length;
    const w = findings.filter((f) => f.level === "warn").length;
    errors += e;
    warnings += w;
    if (!quiet) {
      console.log(`\n${e ? "✗" : "✓"} ${name}${e || w ? ` (${e} error${e === 1 ? "" : "s"}, ${w} warning${w === 1 ? "" : "s"})` : ""}`);
      if (findings.length) console.log(format(findings));
    }
  }
  if (!quiet) console.log(`\n${errors ? `FAIL: ${errors} error(s)` : "PASS"}${warnings ? `, ${warnings} warning(s)` : ""}`);
  return { errors, warnings, sections };
}
