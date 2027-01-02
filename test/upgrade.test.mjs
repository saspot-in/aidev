// `adekit upgrade`: refreshes method files a project has not edited, never touches project-owned files.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const CLI = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "cli.mjs");
const run = (cwd, ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8" });
const hash = (text) => createHash("sha256").update(text.replace(/\r\n/g, "\n")).digest("hex").slice(0, 16);

function scaffold() {
  const dir = mkdtempSync(join(tmpdir(), "adekit-up-"));
  const r = run(dir, "create", "app", "--stack", "none", "--yes", "--skills", "none");
  assert.equal(r.status, 0, r.stderr);
  return join(dir, "app");
}

test("create writes a manifest of method files only", () => {
  const app = scaffold();
  try {
    const m = JSON.parse(readFileSync(join(app, ".adekit", "manifest.json"), "utf8"));
    assert.ok(m.files["AGENTS.md"] && m.files[".claude/agents/builder.md"] && m.files["scripts/guard-team.mjs"]);
    assert.ok(m.files[".ai/skills/adekit-spec/SKILL.md"], "core skills are method files");
    assert.ok(!Object.keys(m.files).some((f) => f.startsWith("spec/") || f === "package.json" || f === "adekit.config.json"));
  } finally {
    rmSync(dirname(app), { recursive: true, force: true });
  }
});

test("upgrade refreshes stale copies, keeps project edits, restores missing files, leaves the spec alone", () => {
  const app = scaffold();
  try {
    const manifestFile = join(app, ".adekit", "manifest.json");
    const m = JSON.parse(readFileSync(manifestFile, "utf8"));
    // stale: an older adekit wrote this version and the project never edited it
    const stale = join(app, ".ai", "commands", "build.md");
    writeFileSync(stale, "old build command\n");
    m.files[".ai/commands/build.md"] = hash("old build command\n");
    writeFileSync(manifestFile, JSON.stringify(m));
    // edited by the project
    const edited = join(app, ".ai", "rules", "core.md");
    writeFileSync(edited, "project rule\n");
    // deleted method file, and a project-owned file
    unlinkSync(join(app, "scripts", "guard-team.mjs"));
    const spec = join(app, "spec", "product.md");
    writeFileSync(spec, "project spec\n");

    const dry = run(app, "upgrade", "--dry-run");
    assert.equal(dry.status, 0, dry.stderr);
    assert.match(dry.stdout, /Dry run/);
    assert.equal(readFileSync(stale, "utf8"), "old build command\n", "dry run writes nothing");

    const r = run(app, "upgrade");
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /updated \(1\): \.ai\/commands\/build\.md/);
    assert.match(r.stdout, /added \(1\): scripts\/guard-team\.mjs/);
    assert.match(r.stdout, /\.ai\/rules\/core\.md/);
    assert.notEqual(readFileSync(stale, "utf8"), "old build command\n");
    assert.equal(readFileSync(edited, "utf8"), "project rule\n", "project edit kept");
    assert.ok(existsSync(`${edited}.adekit-new`), "new version offered next to it");
    assert.ok(existsSync(join(app, "scripts", "guard-team.mjs")));
    assert.equal(readFileSync(spec, "utf8"), "project spec\n");

    const again = run(app, "upgrade");
    assert.match(again.stdout, /\.ai\/rules\/core\.md/, "still reported as edited on the next run");
    assert.doesNotMatch(again.stdout, /updated/);

    const forced = run(app, "upgrade", "--force");
    assert.match(forced.stdout, /updated \(1\): \.ai\/rules\/core\.md/);
    assert.notEqual(readFileSync(edited, "utf8"), "project rule\n");
  } finally {
    rmSync(dirname(app), { recursive: true, force: true });
  }
});

test("upgrade without a manifest treats every differing file as edited", () => {
  const app = scaffold();
  try {
    unlinkSync(join(app, ".adekit", "manifest.json"));
    writeFileSync(join(app, ".ai", "commands", "build.md"), "old\n");
    const r = run(app, "upgrade");
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /no \.adekit\/manifest\.json/);
    assert.equal(readFileSync(join(app, ".ai", "commands", "build.md"), "utf8"), "old\n");
    assert.ok(existsSync(join(app, ".adekit", "manifest.json")), "manifest written for next time");
  } finally {
    rmSync(dirname(app), { recursive: true, force: true });
  }
});

test("create --existing marks files the project already had as edited, so upgrade keeps them", () => {
  const dir = mkdtempSync(join(tmpdir(), "adekit-up-"));
  try {
    writeFileSync(join(dir, "AGENTS.md"), "my own router\n");
    const r = run(dir, "create", "app", "--stack", "none", "--yes", "--skills", "none", "--dir", ".", "--existing");
    assert.equal(r.status, 0, r.stderr);
    const m = JSON.parse(readFileSync(join(dir, ".adekit", "manifest.json"), "utf8"));
    assert.equal(m.files["AGENTS.md"], "edited");
    run(dir, "upgrade");
    assert.equal(readFileSync(join(dir, "AGENTS.md"), "utf8"), "my own router\n");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
