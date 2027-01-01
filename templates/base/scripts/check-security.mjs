// Security gate: secret scan of the project files, then `npm audit` at high severity.
//   node scripts/check-security.mjs [--no-audit]
// Exit 1 on a finding. A line can be exempted with the comment `adekit-allow-secret` (say why next to it).
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const noAudit = process.argv.includes("--no-audit");

// Known token formats: a match is almost certainly a real credential.
const SECRET_PATTERNS = [
  ["private key", /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----/],
  ["AWS access key", /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ["GitHub token", /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/],
  ["Slack token", /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
  ["Stripe live key", /\b[rs]k_live_[A-Za-z0-9]{20,}\b/],
  ["Google API key", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["Anthropic API key", /\bsk-ant-[A-Za-z0-9_-]{20,}\b/],
  ["OpenAI API key", /\bsk-(?:proj-)?[A-Za-z0-9_-]{40,}\b/],
  ["JSON web token", /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/],
];
// A literal value assigned to a secret-looking name: often real, sometimes a test fixture.
const ASSIGNMENT = /\b(?:api[_-]?key|secret|client[_-]?secret|password|passwd|access[_-]?token|auth[_-]?token)\b["']?\s*[:=]\s*["']([^"'\s]{12,})["']/i;
const PLACEHOLDER = /^(?:x+|\*+|changeme|example|placeholder|your[_-].*|<.*>|\$\{.*\}|process\.env.*)$/i;

const SKIP_DIRS = new Set(["node_modules", ".git", ".next", "out", "dist", "build", ".venv", "venv", "__pycache__", "views", "test-results", "playwright-report", ".turbo", "coverage"]);
const TEXT_EXT = /\.(?:[cm]?[jt]sx?|json|ya?ml|toml|ini|cfg|conf|env|md|mdx|txt|py|sh|ps1|html|css|scss|sql|xml|properties|tf|dockerfile)$/i;
const SELF = "scripts/check-security.mjs";

function files() {
  try {
    const out = execFileSync("git", ["ls-files", "-co", "--exclude-standard"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    return out.split("\n").filter(Boolean);
  } catch {
    const found = [];
    const walk = (dir) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(join(dir, e.name)); }
        else found.push(relative(root, join(dir, e.name)).replaceAll("\\", "/"));
      }
    };
    walk(root);
    return found;
  }
}

const errors = [];
const warnings = [];
for (const rel of files()) {
  const name = rel.split("/").pop();
  if (rel.split("/").some((part) => SKIP_DIRS.has(part)) || rel === SELF) continue;
  if (/^\.env(?:\..+)?$/.test(name) && !/\.example$|\.sample$|\.template$/.test(name)) {
    errors.push(`${rel}: environment file in the project tree; keep it untracked and list variables in .env.example`);
    continue;
  }
  if (!TEXT_EXT.test(name) && !/^(?:Dockerfile|\.env.*)$/.test(name)) continue;
  const full = join(root, rel);
  if (!existsSync(full) || statSync(full).size > 1_000_000) continue;
  // Tests need fake credentials: known token formats still fail there, literal assignments do not warn.
  const isTest = /(^|\/)(tests?|e2e|__tests__)\/|\.(test|spec)\.[cm]?[jt]sx?$|(^|\/)test_[^/]*\.py$/.test(rel);
  readFileSync(full, "utf8").split(/\r?\n/).forEach((line, i) => {
    if (line.includes("adekit-allow-secret")) return;
    for (const [label, re] of SECRET_PATTERNS) if (re.test(line)) errors.push(`${rel}:${i + 1}: ${label}`);
    const m = isTest ? null : line.match(ASSIGNMENT);
    if (m && !PLACEHOLDER.test(m[1])) warnings.push(`${rel}:${i + 1}: literal value assigned to a secret-like name`);
  });
}

console.log(`secrets: ${errors.length} error(s), ${warnings.length} warning(s)`);
for (const e of errors) console.log(`  ✗ ${e}`);
for (const w of warnings) console.log(`  ! ${w}`);

let auditFailed = false;
if (noAudit) console.log("audit: skipped (--no-audit)");
else if (!existsSync(join(root, "package-lock.json"))) console.log("audit: skipped (no package-lock.json yet; run npm install)");
else {
  // Under `npm run`, npm_execpath is npm's CLI script: run it with this node, no shell needed on any OS.
  const npmCli = process.env.npm_execpath;
  const args = ["audit", "--audit-level=high", "--json"];
  const r = npmCli && /\.[cm]?js$/.test(npmCli)
    ? spawnSync(process.execPath, [npmCli, ...args], { cwd: root, encoding: "utf8" })
    : spawnSync(`npm ${args.join(" ")}`, { cwd: root, encoding: "utf8", shell: true });
  try {
    const report = JSON.parse(r.stdout);
    if (report.error) throw new Error(report.error.summary ?? "npm audit failed");
    const v = report.metadata?.vulnerabilities ?? {};
    const serious = (v.high ?? 0) + (v.critical ?? 0);
    console.log(`audit: ${v.critical ?? 0} critical, ${v.high ?? 0} high, ${v.moderate ?? 0} moderate, ${v.low ?? 0} low`);
    if (serious) { auditFailed = true; console.log("  ✗ fix with `npm audit fix` or upgrade; see `npm audit` for details"); }
  } catch (e) {
    auditFailed = true;
    console.log(`  ✗ audit could not run (${e.message.split("\n")[0]}). It needs the npm registry; rerun online, or pass --no-audit and say so in the review.`);
  }
}

// Python API (react-ts-python): audit the packages installed in its virtualenv with pip-audit.
const apiDir = join(root, "apps", "api");
if (!noAudit && existsSync(join(apiDir, "requirements.txt"))) {
  const py = join(apiDir, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
  if (!existsSync(py)) {
    auditFailed = true;
    console.log("  ✗ pip-audit: apps/api/.venv not found. Run: npm run setup:api");
  } else {
    const r = spawnSync(py, ["-m", "pip_audit", "--format", "json", "--progress-spinner", "off"], { cwd: apiDir, encoding: "utf8" });
    try {
      const report = JSON.parse(r.stdout);
      const vulnerable = (report.dependencies ?? []).filter((d) => (d.vulns ?? []).length);
      console.log(`pip-audit: ${vulnerable.length} vulnerable package(s)`);
      const uniq = (xs) => [...new Set(xs)].join(", ");
      for (const d of vulnerable) console.log(`  ✗ ${d.name} ${d.version}: ${uniq(d.vulns.map((v) => v.id))} (fix: ${uniq(d.vulns.flatMap((v) => v.fix_versions ?? [])) || "none yet"})`);
      if (vulnerable.some((d) => d.name === "pip")) console.log("  pip itself: npm run setup:api upgrades it.");
      if (vulnerable.length) auditFailed = true;
    } catch {
      auditFailed = true;
      console.log(`  ✗ pip-audit could not run (${(r.stderr || "no output").trim().split("\n").pop()}). It needs PyPI; rerun online, or pass --no-audit and say so in the review.`);
    }
  }
}

if (errors.length || auditFailed) {
  console.log("FAIL");
  process.exit(1);
}
console.log("PASS");
