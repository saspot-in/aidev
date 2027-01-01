// Conformance (P-003 §3): the as-built module graph must match spec/modules/*.md.
// Deterministic: module = a directory directly under a configured module root; dependency = an import
// from one module into another (TS/JS: "@/features/<x>" or a relative path; Python: "features.<x>").
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { toPosix, walk } from "./project.mjs";

const CODE_RE = /\.(?:[cm]?[jt]sx?|py)$/;
const TS_IMPORT_RE = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|require\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s*['"]([^'"]+)['"]/gm;
const PY_IMPORT_RE = /^\s*(?:from\s+([\w.]+)\s+import|import\s+([\w.]+))/gm;

function codeModules(root, moduleRoots, ignore) {
  const mods = new Map(); // slug -> [absolute dirs]
  for (const r of moduleRoots) {
    const dir = join(root, r);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory() && !name.startsWith("_") && !ignore.includes(name)) mods.set(name, [...(mods.get(name) ?? []), full]);
    }
  }
  return mods;
}

function importsOf(file, text) {
  const out = [];
  if (file.endsWith(".py")) for (const m of text.matchAll(PY_IMPORT_RE)) out.push({ spec: m[1] ?? m[2], py: true, line: text.slice(0, m.index).split("\n").length });
  else for (const m of text.matchAll(TS_IMPORT_RE)) out.push({ spec: m[1] ?? m[2] ?? m[3] ?? m[4], py: false, line: text.slice(0, m.index).split("\n").length });
  return out;
}

export function checkConformance(root, spec, config) {
  const out = [];
  const mods = codeModules(root, config.moduleRoots, config.ignore);
  const specMods = new Map(spec.files.filter((f) => f.fm?.kind === "module").map((f) => [f.fm.id?.replace(/^MOD-/, ""), f]));

  // which module a path belongs to
  const owner = (absPath) => {
    for (const [slug, dirs] of mods) if (dirs.some((d) => absPath === d || absPath.startsWith(d + sep))) return slug;
    return null;
  };

  const actual = new Map(); // slug -> Map(dep -> first { file, line })
  for (const [slug, dirs] of mods) {
    const deps = new Map();
    for (const dir of dirs) {
      for (const file of walk(dir, config.ignore).filter((f) => CODE_RE.test(f))) {
        for (const imp of importsOf(file, readFileSync(file, "utf8"))) {
          let dep = null;
          if (imp.py) dep = imp.spec.match(/(?:^|\.)features\.([A-Za-z0-9_]+)/)?.[1] ?? null;
          else if (imp.spec.startsWith("@/features/")) dep = imp.spec.split("/")[2];
          else if (imp.spec.startsWith(".")) dep = owner(resolve(dirname(file), imp.spec));
          if (dep && dep !== slug && mods.has(dep) && !deps.has(dep)) deps.set(dep, { file: toPosix(relative(root, file)), line: imp.line });
        }
      }
    }
    actual.set(slug, deps);
  }

  for (const [slug, dirs] of mods) {
    if (!specMods.has(slug)) out.push({ level: "error", file: toPosix(relative(root, dirs[0])), line: 0, msg: `code module "${slug}" has no spec/modules/${slug}.md (undocumented code: document it or delete it)` });
  }
  for (const [slug, f] of specMods) {
    if (!mods.has(slug)) {
      out.push({ level: f.fm.implemented === true ? "error" : "info", file: f.rel, line: 1, msg: f.fm.implemented === true ? `MOD-${slug} is marked implemented but no code module "${slug}" exists under ${config.moduleRoots.join(", ")}` : `MOD-${slug} not built yet` });
      continue;
    }
    const declared = new Set((f.fm.depends_on ?? []).map((d) => d.replace(/^MOD-/, "")));
    for (const [dep, where] of actual.get(slug)) {
      if (!declared.has(dep)) out.push({ level: "error", file: where.file, line: where.line, msg: `MOD-${slug} imports MOD-${dep}, but ${f.rel} does not list it in depends_on` });
    }
    for (const dep of declared) {
      if (!actual.get(slug).has(dep)) out.push({ level: "warn", file: f.rel, line: 1, msg: `MOD-${slug} declares depends_on MOD-${dep}, but the code never imports it` });
    }
  }
  const edges = [...actual.values()].reduce((n, d) => n + d.size, 0);
  out.push({ level: "info", file: "spec/modules/", line: 0, msg: `conformance: ${mods.size} code module(s), ${specMods.size} spec module(s), ${edges} dependency edge(s) checked` });
  return out;
}
