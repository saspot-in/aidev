// adekit checks (P-003 §3). Each returns findings: { level: "error"|"warn"|"info", file, line, msg }.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { KINDS, STATUSES, capabilityOf, isVerifiable, loadConfig, parseFrontmatter, readSpec, toPosix, walk } from "./project.mjs";

const MERMAID_TYPES = ["flowchart", "graph", "sequenceDiagram", "classDiagram", "stateDiagram", "stateDiagram-v2", "erDiagram", "journey", "gantt", "pie", "mindmap", "timeline", "quadrantChart", "requirementDiagram", "gitGraph", "C4Context", "C4Container", "C4Component", "C4Dynamic", "C4Deployment", "block-beta", "architecture-beta", "sankey-beta", "xychart-beta", "packet-beta"];
const FILE_ID_KIND = { capability: "CAP", module: "MOD" };
const EXTERNAL = /^(CR|SRC)-/;

const err = (file, line, msg) => ({ level: "error", file, line, msg });
const warn = (file, line, msg) => ({ level: "warn", file, line, msg });
const info = (file, line, msg) => ({ level: "info", file, line, msg });

export function checkSpec(root, spec = readSpec(root), config = loadConfig(root)) {
  const out = [];
  if (!spec.files.length) return [err("spec/", 0, "no spec files found")];
  const index = spec.files.find((f) => f.specRel === "index.md");
  if (!index) out.push(err("spec/index.md", 0, "missing spec/index.md (the map the agent always loads)"));

  for (const f of spec.files) {
    if (!f.fm) {
      out.push(err(f.rel, 1, "missing frontmatter (kind, status)"));
      continue;
    }
    if (!KINDS.includes(f.fm.kind)) out.push(err(f.rel, 1, `kind must be one of ${KINDS.join("|")}, got "${f.fm.kind ?? ""}"`));
    if (!STATUSES.includes(f.fm.status)) out.push(err(f.rel, 1, `status must be draft|approved, got "${f.fm.status ?? ""}"`));
    const prefix = FILE_ID_KIND[f.fm.kind];
    if (prefix) {
      const slug = basename(f.rel, ".md");
      if (f.fm.id !== `${prefix}-${slug}`) out.push(err(f.rel, 1, `id must be ${prefix}-${slug} (matches the file name), got "${f.fm.id ?? ""}"`));
    }
    if (f.lines.length > config.specLineBudget) out.push(warn(f.rel, f.lines.length, `${f.lines.length} lines > budget ${config.specLineBudget}: split it or run /compact`));
    if (index && f !== index && !index.text.includes(f.specRel)) out.push(err(f.rel, 1, `not listed in spec/index.md (add "${f.specRel}")`));
  }

  // The index is always loaded: one short line per file. Item lists and change history belong in the file itself.
  if (index) index.lines.forEach((l, i) => {
    if (/^\s*[-*] /.test(l) && l.length > config.indexLineBudget) out.push(warn(index.rel, i + 1, `index line is ${l.length} chars > ${config.indexLineBudget}: say what the file holds, not its items or history`));
  });

  for (const [id, places] of spec.defs) {
    if (places.length > 1) for (const p of places.slice(1)) out.push(err(p.file, p.line, `${id} is defined more than once (first at ${places[0].file}:${places[0].line})`));
    if (isVerifiable(id)) {
      const cap = capabilityOf(id);
      const owner = spec.files.find((f) => f.fm?.id === cap);
      if (!owner) out.push(err(places[0].file, places[0].line, `${id} belongs to ${cap}, which has no capability file`));
      else if (owner.rel !== places[0].file) out.push(err(places[0].file, places[0].line, `${id} must be defined in ${owner.rel}`));
    }
  }

  for (const r of spec.refs) {
    if (EXTERNAL.test(r.id)) {
      const kind = r.id.startsWith("CR-") ? ["changes", "archive/crs"] : ["archive/sources"];
      const found = kind.some((d) => existsSync(join(root, d)) && readdirSync(join(root, d)).some((n) => n.startsWith(r.id)));
      if (!found) out.push(warn(r.file, r.line, `${r.id} not found in ${kind.join(" or ")}`));
    } else if (!spec.defs.has(r.id)) out.push(err(r.file, r.line, `${r.id} is referenced but never defined`));
  }

  for (const m of spec.mermaid) {
    const type = m.firstLine.split(/[\s:;]/)[0];
    if (!MERMAID_TYPES.includes(type)) out.push(err(m.file, m.line, `mermaid block must start with a diagram type (flowchart, sequenceDiagram, erDiagram, …), got "${m.firstLine.slice(0, 40)}"`));
  }
  return out;
}

// Test files: *.test.* / *.spec.* (JS/TS), test_*.py / *_test.py, anything under e2e/.
const isTestFile = (rel) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(rel) || /(^|\/)test_[^/]*\.py$/.test(rel) || /_test\.py$/.test(rel) || /(^|\/)e2e\/.*\.[cm]?[jt]sx?$/.test(rel);
const TAG_RE = /@spec\s+((?:CAP-[\w.-]+|NFR-\d+|CON-\d+)(?:[\s,]+(?:CAP-[\w.-]+|NFR-\d+|CON-\d+))*)/g;

export function collectTags(root, config = loadConfig(root)) {
  const tags = new Map(); // id -> [{ file, line }]
  for (const full of walk(root, config.ignore)) {
    const rel = toPosix(relative(root, full));
    if (!isTestFile(rel)) continue;
    readFileSync(full, "utf8").split(/\r?\n/).forEach((line, i) => {
      for (const m of line.matchAll(TAG_RE)) for (const id of m[1].split(/[\s,]+/).filter(Boolean)) {
        const clean = id.replace(/[.,;:)]+$/, "");
        tags.set(clean, [...(tags.get(clean) ?? []), { file: rel, line: i + 1 }]);
      }
    });
  }
  return tags;
}

// Trace: every acceptance criterion / rule row of an implemented capability has ≥ 1 tagged test.
// Whether those tests pass is the test runner's job (CI runs both).
export function checkTrace(root, spec = readSpec(root), config = loadConfig(root)) {
  const out = [];
  const tags = collectTags(root, config);
  for (const [id, places] of tags) {
    if (!spec.defs.has(id)) for (const p of places) out.push(err(p.file, p.line, `@spec ${id} does not exist in the spec`));
  }
  let total = 0, covered = 0;
  const pending = [];
  for (const f of spec.files.filter((x) => x.fm?.kind === "capability")) {
    const items = [...spec.defs.entries()].filter(([id, pl]) => isVerifiable(id) && pl[0].file === f.rel);
    if (f.fm.implemented !== true) {
      if (items.length) pending.push(`${f.fm.id} (${items.length} items)`);
      continue;
    }
    for (const [id, pl] of items) {
      total++;
      if (tags.has(id)) covered++;
      else out.push(err(pl[0].file, pl[0].line, `${id} has no test tagged "@spec ${id}"`));
    }
  }
  if (total) out.push(info("spec/", 0, `trace: ${covered}/${total} items of implemented capabilities have tagged tests (${Math.round((covered / total) * 100)}%)`));
  else out.push(info("spec/", 0, "trace: no capability is implemented yet, nothing to trace"));
  if (pending.length) out.push(info("spec/", 0, `not implemented yet: ${pending.join(", ")}`));
  return out;
}

const CR_STATUSES = ["draft", "approved", "building", "verifying", "closed"];
const CR_TIERS = ["auto", "brief", "review"];

export function doctor(root) {
  const out = [];
  const inbox = join(root, "inbox");
  const waiting = existsSync(inbox) ? readdirSync(inbox).filter((n) => ![".gitkeep", "README.md"].includes(n)) : [];
  if (waiting.length) out.push(err("inbox/", 0, `${waiting.length} file(s) not ingested yet: ${waiting.join(", ")}. Run /ingest`));
  const changes = join(root, "changes");
  if (existsSync(changes)) {
    for (const name of readdirSync(changes).filter((n) => /^CR-\d{3,}.*\.md$/.test(n))) {
      const rel = `changes/${name}`;
      const { fm } = parseFrontmatter(readFileSync(join(changes, name), "utf8"));
      if (!fm) { out.push(err(rel, 1, "missing frontmatter (id, status, tier)")); continue; }
      if (!name.startsWith(`${fm.id}-`) && name !== `${fm.id}.md`) out.push(err(rel, 1, `file name must start with its id "${fm.id}"`));
      if (!CR_STATUSES.includes(fm.status)) out.push(err(rel, 1, `status must be ${CR_STATUSES.join("|")}`));
      if (!CR_TIERS.includes(fm.tier)) out.push(err(rel, 1, `tier must be ${CR_TIERS.join("|")}`));
      if (fm.status === "closed") out.push(err(rel, 1, "closed CR must move to archive/crs/"));
    }
  }
  return out;
}
