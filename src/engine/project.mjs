// Reads an adekit project: config, spec files, item definitions and references (P-003 §2).
// Deterministic and dependency-free: the same result locally, in the studio and in CI (P-002 D20).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

export const KINDS = ["index", "product", "capability", "quality", "architecture", "data", "module", "operations"];
export const STATUSES = ["draft", "approved"];

const DEFAULT_CONFIG = {
  moduleRoots: ["src/features"],
  specLineBudget: 400,
  indexLineBudget: 140,
  ignore: ["node_modules", ".git", ".next", "dist", "build", "coverage", ".venv", "venv", "__pycache__", "archive", "views", ".adekit", ".ai"],
};

// Every ID the method knows. CR/SRC point into changes/ and archive/ and are not spec items.
export const ID_SOURCE = String.raw`(?:CAP-[a-z0-9]+(?:-[a-z0-9]+)*(?:\.(?:AC|R)\d+[a-z]?)?|NFR-\d+|CON-\d+|MOD-[a-z0-9]+(?:-[a-z0-9]+)*|ENT-[A-Za-z][A-Za-z0-9]*|CR-\d{3,}|SRC-\d{3,})`;
const ID_RE = () => new RegExp(String.raw`(?<![A-Za-z0-9_-])${ID_SOURCE}(?![A-Za-z0-9_-])`, "g");
const LIST_DEF_RE = new RegExp(String.raw`^\s*[-*]\s+\*\*(${ID_SOURCE})\*\*`);
const TABLE_DEF_RE = new RegExp(String.raw`^\|\s*(${ID_SOURCE})\s*\|`);

export const toPosix = (p) => p.split(sep).join("/");

export function loadConfig(root) {
  const file = join(root, "adekit.config.json");
  const user = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  return { ...DEFAULT_CONFIG, ...user, ignore: [...new Set([...DEFAULT_CONFIG.ignore, ...(user.ignore ?? [])])] };
}

// Recursive file walk that skips ignored directory names.
export function walk(dir, ignore, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (!ignore.includes(name)) walk(full, ignore, out);
    } else out.push(full);
  }
  return out;
}

// Minimal frontmatter: `key: value` and `key: [a, b]`. Enough for the spec schema; no YAML dependency.
export function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { fm: null, bodyStart: 0 };
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if (/^\[.*\]$/.test(v)) v = v.slice(1, -1).split(",").map((s) => s.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
    else if (v === "true" || v === "false") v = v === "true";
    else v = v.replace(/^["']|["']$/g, "");
    fm[kv[1]] = v;
  }
  return { fm, bodyStart: m[0].split(/\r?\n/).length - 1 };
}

export function readSpec(root) {
  const specDir = join(root, "spec");
  const files = walk(specDir, [])
    .filter((f) => f.endsWith(".md"))
    .map((full) => {
      const text = readFileSync(full, "utf8");
      const { fm, bodyStart } = parseFrontmatter(text);
      return { full, rel: toPosix(relative(root, full)), specRel: toPosix(relative(specDir, full)), text, lines: text.split(/\r?\n/), fm, bodyStart };
    })
    .sort((a, b) => a.rel.localeCompare(b.rel));

  const defs = new Map(); // id -> [{ file, line }]
  const refs = []; // { id, file, line }
  const mermaid = []; // { file, line, firstLine }
  const addDef = (id, file, line) => defs.set(id, [...(defs.get(id) ?? []), { file, line }]);

  for (const f of files) {
    if (f.fm?.id) addDef(f.fm.id, f.rel, 1);
    for (const dep of f.fm?.depends_on ?? []) refs.push({ id: dep, file: f.rel, line: 1 });
    let fence = null;
    let inComment = false; // HTML comments hold guidance and examples, not spec items
    for (let i = f.bodyStart; i < f.lines.length; i++) {
      let line = f.lines[i];
      if (!fence) {
        let visible = "";
        let rest = line;
        while (rest.length) {
          if (inComment) {
            const end = rest.indexOf("-->");
            if (end < 0) { rest = ""; break; }
            rest = rest.slice(end + 3);
            inComment = false;
          } else {
            const start = rest.indexOf("<!--");
            if (start < 0) { visible += rest; break; }
            visible += rest.slice(0, start);
            rest = rest.slice(start + 4);
            inComment = true;
          }
        }
        line = visible;
      }
      const fenceMatch = line.match(/^\s*(```|~~~)\s*([\w-]*)/);
      if (fenceMatch) {
        if (!fence) {
          fence = { lang: fenceMatch[2], start: i + 1 };
          if (fence.lang === "mermaid") mermaid.push({ file: f.rel, line: i + 1, firstLine: (f.lines.slice(i + 1).find((l) => l.trim()) ?? "").trim() });
        } else fence = null;
        continue;
      }
      if (fence && fence.lang !== "mermaid") continue; // code samples are not spec items
      const def = fence ? null : line.match(LIST_DEF_RE)?.[1] ?? line.match(TABLE_DEF_RE)?.[1];
      if (def) addDef(def, f.rel, i + 1);
      for (const m of line.matchAll(ID_RE())) {
        if (m[0] === def && m.index === line.indexOf(def)) continue;
        refs.push({ id: m[0], file: f.rel, line: i + 1 });
      }
    }
  }
  return { root, specDir, files, defs, refs, mermaid };
}

// Items that must be verified by tagged tests: acceptance criteria and decision-table rows.
export const isVerifiable = (id) => /^CAP-.+\.(AC|R)\d+[a-z]?$/.test(id);
export const capabilityOf = (id) => id.replace(/\.(AC|R)\d+[a-z]?$/, "");
