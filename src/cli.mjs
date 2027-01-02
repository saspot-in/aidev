#!/usr/bin/env node
// adekit — scaffold a project with the agent context layer.
//   adekit create [name] [--stack next-ts] [--skills a,b|all|none] [--yes] [--dir path] [--existing]
//   adekit add-skill <name...>        (run inside a project)
//   adekit upgrade [--dry-run] [--force]   (run inside a project: refresh the method files)
//   adekit skills                     (list catalog)
//   adekit check [spec|trace|conformance|doctor|all]   (run inside a project; P-003 §3)
//   adekit doctor
//   adekit views sow
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as p from "@clack/prompts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TEMPLATES = join(ROOT, "templates");
const CATALOG = join(ROOT, "skills");

// overlays: template dirs copied over `base` in order. Dirs starting with "_" are shared parts, not stacks.
const STACKS = {
  "next-ts": {
    label: "Next.js (App Router) + TypeScript",
    overlays: ["next-ts"],
    moduleRoots: ["src/features"],
    summary:
      "Next.js (App Router) · TypeScript strict · Tailwind CSS · shadcn/ui + Radix + Magic UI · single theme in `theme.css`. Backend via Server Components/Actions/Route Handlers.",
  },
  "react-ts-node": {
    label: "React (Vite) + Node API (Fastify), all TypeScript",
    overlays: ["_web", "react-ts-node"],
    moduleRoots: ["apps/web/src/features", "apps/api/src/features"],
    specIndex: "- modules/health.md: MOD-health: API liveness endpoint",
    summary:
      "npm workspaces: `apps/web` (React 19 + Vite + Tailwind + shadcn/Radix/Magic UI, theme in root `theme.css`), `apps/api` (Node + Fastify + zod), `packages/contract` (shared zod schemas = API contract).",
  },
  "react-ts-python": {
    label: "React (Vite) + Python API (FastAPI)",
    overlays: ["_web", "react-ts-python"],
    moduleRoots: ["apps/web/src/features", "apps/api/app/features"],
    specIndex: "- modules/health.md: MOD-health: API liveness endpoint",
    setup: "npm run setup:api   # creates apps/api/.venv and installs Python deps",
    summary:
      "`apps/web` (React 19 + Vite + Tailwind + shadcn/Radix/Magic UI, theme in root `theme.css`) + `apps/api` (Python + FastAPI). Contract = OpenAPI (`packages/contract/openapi.json`) → generated TS types; drift gated by `npm run contract:check`.",
  },
  none: {
    label: "No stack yet (method only; pick the stack later through a CR)",
    overlays: ["none"],
    moduleRoots: [],
    summary: "Not chosen yet. The stack is decided through a CR once requirements are clear; record it here and in `adekit.config.json`.",
  },
};

const slug = (s) => s.trim().toLowerCase().replace(/[^a-z0-9-_.]+/g, "-").replace(/^-+|-+$/g, "");

function parseArgs(argv) {
  const flags = {};
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        flags[key] = next;
        i++;
      } else flags[key] = true;
    } else pos.push(a);
  }
  return { flags, pos };
}

function readSkillMeta(dir) {
  const file = join(CATALOG, dir, "SKILL.md");
  const text = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const fm = text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
  const lines = fm.split("\n");
  // single-line values, and YAML folded/literal blocks (`key: >` followed by indented lines)
  const get = (key) => {
    const at = lines.findIndex((l) => l.startsWith(`${key}:`));
    if (at < 0) return "";
    let value = lines[at].slice(key.length + 1).trim();
    if (/^[>|][+-]?$/.test(value)) {
      const parts = [];
      for (let i = at + 1; i < lines.length && /^\s+\S/.test(lines[i]); i++) parts.push(lines[i].trim());
      value = parts.join(" ");
    }
    return value.replace(/^["']|["']$/g, "");
  };
  return { dir, name: get("name") || dir, description: get("description") };
}

function catalog() {
  if (!existsSync(CATALOG)) return [];
  return readdirSync(CATALOG, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("_") && !d.name.startsWith(".") && existsSync(join(CATALOG, d.name, "SKILL.md")))
    .map((d) => readSkillMeta(d.name));
}

function replaceTokens(dir, tokens) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".git") continue;
      replaceTokens(full, tokens);
    } else if (/\.(md|json|ts|tsx|mjs|css|txt|py|toml|html|yml|yaml)$/.test(entry.name) || entry.name === ".gitignore") {
      let text = readFileSync(full, "utf8");
      const next = Object.entries(tokens).reduce((t, [k, v]) => t.split(k).join(v), text);
      if (next !== text) writeFileSync(full, next);
    }
  }
}

// Skills that every project gets (AGENTS.md and .ai/commands depend on them). Installed from the local catalog only.
const CORE_SKILLS = ["caveman", "adekit-spec", "adekit-ingest", "adekit-test-tagging", "adekit-deliverables"];

// How a generated project depends on adekit. From a git checkout (internal testing, before any npm release;
// P-002 D24) it links the checkout; from an installed package it pins the running version.
function adekitDependency() {
  if (existsSync(join(ROOT, ".git"))) return `file:${ROOT.replaceAll("\\", "/")}`;
  return `^${JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version}`;
}

// Adds the method scripts and the adekit dev dependency to the stack's package.json.
function wireMethod(dir) {
  const file = join(dir, "package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  pkg.scripts = { ...pkg.scripts, check: "adekit check", "check:security": "node scripts/check-security.mjs", "views:sow": "adekit views sow" };
  pkg.devDependencies = { ...pkg.devDependencies, adekit: adekitDependency() };
  pkg.devDependencies = Object.fromEntries(Object.entries(pkg.devDependencies).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
}

// Skill docs reference their own files as `skills/<name>/...`; in a project they live under `.ai/skills/`
// (vendor-neutral, works in any agent/IDE). Also normalize the python launcher for the OS doing the scaffold.
function rewriteSkillPaths(dir, name) {
  const re = new RegExp(String.raw`(?<![\w./-])(?:\.claude/)?skills/${name}/`, "g");
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) rewriteSkillPaths(full, name);
    else if (entry.name.endsWith(".md")) {
      const text = readFileSync(full, "utf8");
      let next = text.replace(re, `.ai/skills/${name}/`);
      if (process.platform === "win32") next = next.replace(/\bpython3\b/g, "python");
      if (next !== text) writeFileSync(full, next);
    }
  }
}

function installSkills(targetDir, names) {
  for (const name of names) {
    const src = join(CATALOG, name);
    if (!existsSync(join(src, "SKILL.md"))) throw new Error(`skill not in catalog: ${name}`);
    const dest = join(targetDir, ".ai", "skills", name);
    cpSync(src, dest, { recursive: true });
    rewriteSkillPaths(dest, name);
  }
  // MIT requires the upstream copyright notices to travel with the copied skills.
  const notices = join(CATALOG, "..", "THIRD_PARTY_NOTICES.md");
  if (existsSync(notices)) cpSync(notices, join(targetDir, ".ai", "skills", "THIRD_PARTY_NOTICES.md"));
  spawnSync(process.execPath, [join("scripts", "build-skills-index.mjs"), "--quiet"], { cwd: targetDir, stdio: "inherit" });
}

// Renders the templates for a stack into a fresh staging dir (caller removes it).
function render(stack, projectName, skills) {
  const staging = mkdtempSync(join(tmpdir(), "adekit-"));
  cpSync(join(TEMPLATES, "base"), staging, { recursive: true });
  for (const overlay of STACKS[stack].overlays) cpSync(join(TEMPLATES, overlay), staging, { recursive: true });
  for (const f of ["gitignore", "gitattributes"]) if (existsSync(join(staging, f))) renameSync(join(staging, f), join(staging, `.${f}`));
  replaceTokens(staging, {
    __PROJECT_NAME__: projectName,
    __STACK_SUMMARY__: STACKS[stack].summary,
    __STACK_SPEC_INDEX__: STACKS[stack].specIndex ?? "",
    __STACK__: stack,
    __MODULE_ROOTS__: JSON.stringify(STACKS[stack].moduleRoots),
  });
  wireMethod(staging);
  installSkills(staging, skills);
  return staging;
}

// Method files: owned by adekit and refreshed by `adekit upgrade`. Everything else (spec, code, theme,
// configs, e2e pages, package.json) belongs to the project and is never touched by an upgrade.
const METHOD = /^(AGENTS\.md|CLAUDE\.md|inbox\/README\.md|archive\/README\.md|\.claude\/settings\.json|\.ai\/(agents|commands|rules|templates|skills)\/.+|\.ai\/libs\/(README\.md|_TEMPLATE\.md|presets\/.+)|\.claude\/(agents|commands)\/.+|\.cursor\/.+|scripts\/[^/]+\.mjs)$/;
const MANIFEST = join(".adekit", "manifest.json");
const hash = (file) => createHash("sha256").update(readFileSync(file, "utf8").replace(/\r\n/g, "\n")).digest("hex").slice(0, 16);

function listFiles(dir, base = dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) listFiles(full, base, out);
    else out.push(relative(base, full).replaceAll("\\", "/"));
  }
  return out;
}

// Records the hash of every method file as adekit wrote it, so an upgrade can tell project edits from stale copies.
function writeManifest(target, staging, projectOwned = []) {
  const files = {};
  for (const rel of listFiles(staging).filter((r) => METHOD.test(r))) files[rel] = projectOwned.includes(rel) ? "edited" : hash(join(staging, rel));
  const version = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;
  mkdirSync(join(target, ".adekit"), { recursive: true });
  const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(join(target, MANIFEST), `${JSON.stringify({ adekit: version, files: sorted }, null, 2)}\n`);
}

function upgrade({ flags }) {
  const root = process.cwd();
  const configFile = join(root, "adekit.config.json");
  if (!existsSync(join(root, "AGENTS.md")) || !existsSync(configFile)) throw new Error("run inside a project root (AGENTS.md and adekit.config.json not found)");
  const stack = JSON.parse(readFileSync(configFile, "utf8")).stack ?? "none";
  if (!STACKS[stack]) throw new Error(`unknown stack "${stack}" in adekit.config.json`);
  const pkgFile = join(root, "package.json");
  const projectName = existsSync(pkgFile) ? JSON.parse(readFileSync(pkgFile, "utf8")).name : slug(basename(root));
  const skillsDir = join(root, ".ai", "skills");
  const installed = existsSync(skillsDir) ? readdirSync(skillsDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : [];
  const known = new Set(catalog().map((s) => s.dir));
  const skills = [...new Set([...CORE_SKILLS, ...installed.filter((s) => known.has(s))])];
  const manifestFile = join(root, MANIFEST);
  const old = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, "utf8")).files ?? {} : null;
  const dry = Boolean(flags["dry-run"]);
  const result = { added: [], updated: [], conflicts: [], obsolete: [] };
  const staging = render(stack, projectName, skills);
  try {
    const fresh = listFiles(staging).filter((r) => METHOD.test(r));
    for (const rel of fresh) {
      const src = join(staging, rel);
      const dest = join(root, rel);
      if (!existsSync(dest)) result.added.push(rel);
      else if (hash(dest) === hash(src)) continue;
      else if (flags.force || (old && old[rel] === hash(dest))) result.updated.push(rel);
      else {
        result.conflicts.push(rel);
        if (!dry) cpSync(src, `${dest}.adekit-new`);
        continue;
      }
      if (!dry) {
        mkdirSync(dirname(dest), { recursive: true });
        cpSync(src, dest);
      }
    }
    for (const rel of Object.keys(old ?? {})) if (!fresh.includes(rel) && existsSync(join(root, rel))) result.obsolete.push(rel);
    if (!dry) {
      // Conflicted files keep the hash of what the project has, so the next upgrade still sees them as edited.
      writeManifest(root, staging);
      const m = JSON.parse(readFileSync(manifestFile, "utf8"));
      for (const rel of result.conflicts) m.files[rel] = old?.[rel] ?? "edited";
      writeFileSync(manifestFile, `${JSON.stringify(m, null, 2)}\n`);
      spawnSync(process.execPath, [join("scripts", "build-skills-index.mjs"), "--quiet"], { cwd: root, stdio: "inherit" });
    }
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
  const line = (label, list) => (list.length ? `\n  ${label} (${list.length}): ${list.join(", ")}` : "");
  console.log(
    `${dry ? "Dry run, nothing written" : "Upgraded method files"} (stack ${stack})` +
      line("added", result.added) +
      line("updated", result.updated) +
      line(`edited by the project, new version saved as <file>.adekit-new`, result.conflicts) +
      line("no longer shipped by adekit (left in place)", result.obsolete) +
      (old || flags.force ? "" : "\n  no .adekit/manifest.json: every file that differs counts as edited; review, then rerun with --force to take adekit's version") +
      (result.added.length + result.updated.length + result.conflicts.length ? "" : "\n  already up to date"),
  );
  return result;
}

async function create({ flags, pos }) {
  const interactive = !flags.yes && process.stdin.isTTY;
  if (interactive) p.intro("adekit create");

  let name = pos[0];
  if (!name) {
    if (!interactive) throw new Error("project name required");
    name = await p.text({ message: "Project name", placeholder: "my-site", validate: (v) => (slug(v ?? "") ? undefined : "required") });
    if (p.isCancel(name)) return p.cancel("cancelled");
  }

  let stack = flags.stack;
  if (!stack) {
    const keys = Object.keys(STACKS);
    if (keys.length === 1 || !interactive) stack = keys[0];
    else {
      stack = await p.select({ message: "Stack", options: keys.map((k) => ({ value: k, label: STACKS[k].label })) });
      if (p.isCancel(stack)) return p.cancel("cancelled");
    }
  }
  if (!STACKS[stack] || !STACKS[stack].overlays.every((o) => existsSync(join(TEMPLATES, o)))) throw new Error(`unknown stack "${stack}". available: ${Object.keys(STACKS).join(", ")}`);

  const cat = catalog();
  const optional = cat.filter((s) => !CORE_SKILLS.includes(s.dir));
  let skills = [];
  if (flags.skills === "all") skills = optional.map((s) => s.dir);
  else if (typeof flags.skills === "string" && flags.skills !== "none") skills = flags.skills.split(",").map((s) => s.trim()).filter(Boolean);
  else if (interactive && optional.length && flags.skills === undefined) {
    const picked = await p.multiselect({
      message: "Skills to install (space to toggle)",
      options: optional.map((s) => ({ value: s.dir, label: s.name, hint: s.description.slice(0, 70) })),
      required: false,
    });
    if (p.isCancel(picked)) return p.cancel("cancelled");
    skills = picked;
  }
  const missingCore = CORE_SKILLS.filter((s) => !cat.some((c) => c.dir === s));
  if (missingCore.length) throw new Error(`core skill(s) missing from catalog (${CATALOG}): ${missingCore.join(", ")}`);
  skills = [...new Set([...CORE_SKILLS, ...skills])];
  const known = new Set(cat.map((s) => s.dir));
  const missing = skills.filter((s) => !known.has(s));
  if (missing.length) throw new Error(`skill(s) not in catalog: ${missing.join(", ")}`);

  const target = resolve(process.cwd(), flags.dir ?? name);
  if (existsSync(target) && readdirSync(target).length && !flags.existing) {
    throw new Error(`target not empty: ${target} (pass --existing to add files without overwriting anything)`);
  }

  // Build in a staging dir, then merge into the target. Files already in the target are never overwritten.
  const staging = render(stack, slug(basename(name)), skills);
  const skipped = [];
  try {
    mkdirSync(target, { recursive: true });
    cpSync(staging, target, {
      recursive: true,
      filter: (src, dest) => {
        if (statSync(src).isFile() && existsSync(dest)) {
          skipped.push(relative(staging, src).replaceAll("\\", "/"));
          return false;
        }
        return true;
      },
    });
    // Files the project already had are its own: mark them edited so an upgrade never overwrites them.
    writeManifest(target, staging, skipped);
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }

  const kept = skipped.length ? `\n  kept existing (not overwritten): ${skipped.join(", ")}` : "";
  const done = `Created ${target}\n  stack:  ${stack}\n  skills: ${skills.length ? skills.join(", ") : "none"}${kept}`;
  const setup = STACKS[stack].setup ? `\n${STACKS[stack].setup}` : "";
  const app = stack === "none" ? "" : "\nnpx playwright install chromium   # once, for e2e\nnpm run dev";
  const next = `cd ${basename(target)}\nnpm install${setup}\nnpm run check${app}\nthen, in your agent: put a brief in inbox/ and run /ingest`;
  if (interactive) {
    p.note(next, "Next");
    p.outro(done);
  } else console.log(`${done}\n\nNext:\n${next}`);
}

function addSkill({ pos }) {
  if (!pos.length) throw new Error("usage: adekit add-skill <name...>");
  if (!existsSync(join(process.cwd(), "AGENTS.md"))) throw new Error("run inside a project root (AGENTS.md not found)");
  installSkills(process.cwd(), pos);
  console.log(`installed: ${pos.join(", ")}; skills index updated`);
}

function listSkills() {
  const cat = catalog();
  if (!cat.length) return console.log(`catalog empty. add skills to ${CATALOG}`);
  for (const s of cat) console.log(`${s.name.padEnd(28)} ${s.description}`);
}

const USAGE = `usage:
  adekit create [name] [--stack next-ts|react-ts-node|react-ts-python|none] [--skills a,b|all|none] [--yes]
  adekit add-skill <name...>
  adekit upgrade [--dry-run] [--force]
  adekit skills
  adekit check [spec|trace|conformance|doctor|all]
  adekit doctor
  adekit views sow`;

const [cmd, ...rest] = process.argv.slice(2);
const args = parseArgs(rest);
try {
  if (cmd === "create") await create(args);
  else if (cmd === "add-skill") addSkill(args);
  else if (cmd === "upgrade") upgrade(args);
  else if (cmd === "skills") listSkills();
  else if (cmd === "check" || cmd === "doctor") {
    const { runChecks } = await import("./engine/run.mjs");
    const { errors } = await runChecks(process.cwd(), cmd === "doctor" ? "doctor" : args.pos[0] ?? "all");
    process.exitCode = errors ? 1 : 0;
  } else if (cmd === "views") {
    const { buildView } = await import("./engine/views.mjs");
    console.log(`wrote ${buildView(process.cwd(), args.pos[0] ?? "sow")}`);
  } else console.log(USAGE);
} catch (e) {
  console.error(`error: ${e.message}`);
  process.exit(1);
}
