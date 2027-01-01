// Template invariants: the agent team, the commands and the security gate stay consistent.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..", "templates", "base");
const read = (rel) => readFileSync(join(BASE, rel), "utf8").replace(/\r\n/g, "\n");
const frontmatter = (text) => Object.fromEntries((text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "").split("\n").map((l) => [l.slice(0, l.indexOf(":")).trim(), l.slice(l.indexOf(":") + 1).trim()]));

const agents = readdirSync(join(BASE, ".ai", "agents")).filter((f) => f.endsWith(".md") && f !== "README.md" && !f.startsWith("_")).map((f) => f.slice(0, -3));
const commands = readdirSync(join(BASE, ".ai", "commands")).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3));
const READ_ONLY = ["code-reviewer", "security-reviewer", "ui-reviewer"];

test("the team has the ten specialist agents", () => {
  assert.deepEqual(agents.sort(), ["analyst", "architect", "builder", "code-reviewer", "devops", "pm", "security-reviewer", "spec-steward", "test-engineer", "ui-reviewer"]);
});

test("every agent has a Claude Code subagent file pointing to its definition", () => {
  for (const name of agents) {
    const rel = `.claude/agents/${name}.md`;
    assert.ok(existsSync(join(BASE, rel)), `${rel} missing`);
    const text = read(rel);
    const fm = frontmatter(text);
    assert.equal(fm.name, name, `${rel} name`);
    assert.ok(fm.description?.length > 40, `${rel} needs a description that says when to use it`);
    assert.ok(fm.tools, `${rel} must restrict tools`);
    assert.ok(text.includes(`.ai/agents/${name}.md`), `${rel} must point to .ai/agents/${name}.md`);
    assert.equal(frontmatter(read(`.ai/agents/${name}.md`)).name, name, `.ai/agents/${name}.md name`);
  }
  assert.deepEqual(readdirSync(join(BASE, ".claude", "agents")).map((f) => f.slice(0, -3)).sort(), [...agents].sort(), "no orphan subagent files");
});

test("reviewers cannot edit files and the pm cannot edit existing ones", () => {
  for (const name of READ_ONLY) {
    const tools = frontmatter(read(`.claude/agents/${name}.md`)).tools.split(",").map((t) => t.trim());
    assert.ok(!tools.includes("Edit") && !tools.includes("Write"), `${name} has write tools: ${tools}`);
  }
  assert.ok(!frontmatter(read(".claude/agents/pm.md")).tools.includes("Edit"));
});

test("every command has Claude Code and Cursor pointers and is listed in AGENTS.md", () => {
  const router = read("AGENTS.md");
  for (const c of commands) {
    for (const dir of [".claude/commands", ".cursor/commands"]) {
      const rel = `${dir}/${c}.md`;
      assert.ok(existsSync(join(BASE, rel)), `${rel} missing`);
      assert.ok(read(rel).includes(`.ai/commands/${c}.md`), `${rel} must point to .ai/commands/${c}.md`);
    }
    assert.ok(router.includes(`/${c}`), `AGENTS.md does not list /${c}`);
  }
});

test("commands only delegate to agents that exist", () => {
  const known = new Set(agents);
  for (const c of commands) {
    for (const [, name] of read(`.ai/commands/${c}.md`).matchAll(/`([a-z]+(?:-[a-z]+)*)`/g)) {
      if (/(?:^|-)(?:analyst|architect|engineer|builder|reviewer|devops|pm|steward)$/.test(name)) assert.ok(known.has(name), `/${c} names unknown agent ${name}`);
    }
  }
});

// check-security.mjs, run on a scratch directory (no git, so it walks the tree).
function scan(files) {
  const dir = mkdtempSync(join(tmpdir(), "adekit-sec-"));
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), text);
  }
  const r = spawnSync(process.execPath, [join(BASE, "scripts", "check-security.mjs"), "--no-audit"], { cwd: dir, encoding: "utf8" });
  rmSync(dir, { recursive: true, force: true });
  return { code: r.status, out: r.stdout };
}
// Built at runtime so this repository never contains a literal credential pattern.
const fakeAws = "AKIA" + "ABCDEFGHIJKLMNOP";

test("secret scan passes clean code", () => {
  const r = scan({ "app.ts": "export const apiKey = process.env.API_KEY;\n", ".env.example": "API_KEY=\n" });
  assert.equal(r.code, 0, r.out);
});

test("secret scan fails on a known token format", () => {
  const r = scan({ "config.ts": `const key = "${fakeAws}";\n` });
  assert.equal(r.code, 1);
  assert.match(r.out, /config\.ts:1: AWS access key/);
});

test("secret scan fails on an environment file in the tree", () => {
  const r = scan({ ".env": "API_KEY=abc\n" });
  assert.equal(r.code, 1);
  assert.match(r.out, /\.env: environment file/);
});

test("secret scan warns on literal secret-like assignments and honours the allow comment", () => {
  const warn = scan({ "db.ts": 'const password = "hunter2hunter2";\n' });
  assert.equal(warn.code, 0);
  assert.match(warn.out, /db\.ts:1: literal value assigned/);
  const allowed = scan({ "fixture.ts": `const key = "${fakeAws}"; // adekit-allow-secret: documented test fixture\n` });
  assert.equal(allowed.code, 0, allowed.out);
});

// Achromatic oklch(L 0 0): relative luminance is L³ (oklab L is the cube root of luminance for greys).
test("theme tokens for field edges and focus meet 3:1 contrast in light and dark (WCAG 1.4.11, 2.4.7)", () => {
  for (const rel of ["../next-ts/theme.css", "../_web/theme.css"]) {
    const css = read(rel);
    for (const [label, block] of [["light", css.match(/:root\s*\{([\s\S]*?)\}/)?.[1]], ["dark", css.match(/\.dark\s*\{([\s\S]*?)\}/)?.[1]]]) {
      const lum = (name) => {
        const m = block.match(new RegExp(`--${name}:\\s*oklch\\(([\\d.]+) 0 0\\)`));
        assert.ok(m, `${rel} ${label}: --${name} must be an opaque grey oklch(L 0 0)`);
        return Number(m[1]) ** 3;
      };
      const bg = lum("background");
      for (const token of ["input", "ring"]) {
        const [hi, lo] = [Math.max(lum(token), bg), Math.min(lum(token), bg)];
        const ratio = (hi + 0.05) / (lo + 0.05);
        assert.ok(ratio >= 3, `${rel} ${label}: --${token} contrast ${ratio.toFixed(2)}:1 < 3:1`);
      }
    }
    assert.ok(!/outline-ring\/\d+/.test(css), `${rel}: focus outline must not be made translucent`);
  }
});

test("eslint in every stack ignores views/ (generated deliverables and reviewer scratch) and .ai/", () => {
  const templates = join(BASE, "..");
  const stacks = readdirSync(templates).filter((d) => existsSync(join(templates, d, "eslint.config.mjs")));
  assert.ok(stacks.length >= 3, `expected the three code stacks, found ${stacks.join(", ")}`);
  for (const stack of stacks) {
    const config = readFileSync(join(templates, stack, "eslint.config.mjs"), "utf8");
    const ignores = config.match(/globalIgnores\(\[([^\]]*)\]/)?.[1] ?? "";
    for (const path of ['"views/**"', '".ai/**"']) assert.ok(ignores.includes(path), `${stack}: globalIgnores lacks ${path}`);
  }
});

test("secret scan does not warn on fake credentials in tests but still fails on known token formats there", () => {
  const quiet = scan({ "src/auth/tests/fixtures.ts": 'const password = "correct horse battery";\n', "e2e/staff.spec.ts": 'const secret = "another-fake-value";\n' });
  assert.equal(quiet.code, 0, quiet.out);
  assert.doesNotMatch(quiet.out, /literal value assigned/);
  const token = scan({ "src/auth/tests/fixtures.ts": `const key = "${fakeAws}";\n` });
  assert.equal(token.code, 1, token.out);
});

test("every agent reports in caveman: router rule, team guide, each subagent, core skill installed", () => {
  const router = read("AGENTS.md");
  assert.match(router, /## Output[\s\S]*caveman[\s\S]*\.ai\/skills\/caveman\/SKILL\.md/);
  assert.match(router, /normal prose/, "AGENTS.md must say which files stay normal prose");
  assert.match(read(".ai/agents/README.md"), /report[^\n]*caveman/);
  for (const name of agents) assert.match(read(join(".claude", "agents", `${name}.md`)), /caveman/, `${name} subagent lacks the caveman rule`);
  const cli = readFileSync(join(BASE, "..", "..", "src", "cli.mjs"), "utf8");
  assert.match(cli, /CORE_SKILLS = \[[^\]]*"caveman"/, "caveman must be a core (always installed) skill");
  assert.ok(existsSync(join(BASE, "..", "..", "skills", "caveman", "SKILL.md")), "caveman skill missing from the catalog");
});
