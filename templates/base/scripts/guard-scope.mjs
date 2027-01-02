// Enforces each agent's write scope (.ai/agents/<name>.md `writes:`) on Edit/Write tool calls.
// Claude Code PreToolUse hook, declared in each subagent's frontmatter:
//   node scripts/guard-scope.mjs <agent>        reads the tool call as JSON from stdin
// and in .claude/settings.json for the main session (the lead):
//   node scripts/guard-scope.mjs --lead         subagent calls carry agent_type and keep their own scope;
//                                               calls without it are the lead's. ADEKIT_LEAD_GUARD=off disables it.
// Exit 0 = allowed (or not a file write inside the project), exit 2 = blocked with the reason on stderr.
// Bash can still write files: reviewers check scope too, this guard catches the common case.
import { readFileSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";

const TEST = /(^|\/)(tests?|e2e|__tests__)\/|\.(test|spec)\.[cm]?[jt]sx?$|(^|\/)(test_[^/]*|conftest)\.py$/;
const METHOD = /^(AGENTS\.md|CLAUDE\.md|\.ai\/agents\/|\.claude\/agents\/|\.ai\/commands\/|\.claude\/commands\/|\.cursor\/)/;
const DEPLOY = /^(\.github\/|deploy\/|infra\/|Dockerfile|\.dockerignore$|(docker-)?compose[^/]*\.ya?ml$|vercel\.json$|netlify\.toml$|fly\.toml$|render\.yaml$|CHANGELOG\.md$|spec\/operations\.md$)/;

// Each rule gets the project-relative path (forward slashes) and the tool input; returns null when allowed, else the scope text.
const SCOPES = {
  "test-engineer": (p) => (TEST.test(p) ? null : "test files only (tests/, e2e/, *.test.*, *.spec.*, test_*.py)"),
  builder: (p, input) => {
    if (TEST.test(p)) return "source and config, never tests (route wrong tests to the test-engineer)";
    if (/^spec\/(capabilities|modules)\//.test(p) && onlyImplementedFlag(input)) return null;
    if (/^(spec|changes|archive|inbox)\//.test(p) || METHOD.test(p)) return "source and config; in spec/ only `implemented:` flags";
    return null;
  },
  analyst: (p) => (/^(spec|changes)\/|^archive\/sources\//.test(p) ? null : "spec/, changes/, archive/sources/"),
  architect: (p) => (/^(spec|changes)\//.test(p) ? null : "spec/ (architecture, data, modules, quality) and the CR's plan"),
  devops: (p) => (DEPLOY.test(p) ? null : "CI, deploy and container config, spec/operations.md, CHANGELOG.md"),
  pm: (p) => (/^(changes|archive\/deliverables)\//.test(p) ? null : "the CR's verification summary and archive/deliverables/"),
  "spec-steward": (p) => (/^(spec|archive)\//.test(p) ? null : "spec/ wording and structure, archive/"),
  lead: (p) => (/^changes\//.test(p) ? null : "the CR records in changes/"),
};

function onlyImplementedFlag(input) {
  const strip = (s) => (s ?? "").split(/\r?\n/).filter((l) => !/^implemented:\s*(true|false)\s*$/.test(l.trim())).join("\n");
  const edits = input.edits ?? (input.old_string !== undefined ? [input] : null);
  if (!edits) return false; // Write replaces the whole file
  return edits.every((e) => strip(e.old_string) === strip(e.new_string));
}

let call = {};
try {
  call = JSON.parse(readFileSync(0, "utf8") || "{}");
} catch {
  process.exit(0);
}
const arg = process.argv[2];
const leadGuard = process.env.ADEKIT_LEAD_GUARD !== "off";
const agent = arg === "--lead" ? (call.agent_type ?? (leadGuard ? "lead" : undefined)) : (arg ?? call.agent_type);
const rule = SCOPES[agent];
const input = call.tool_input ?? {};
const file = input.file_path ?? input.notebook_path;
if (!rule || !file) process.exit(0);

const root = resolve(process.env.CLAUDE_PROJECT_DIR ?? call.cwd ?? process.cwd());
const rel = relative(root, resolve(root, file)).replaceAll("\\", "/");
if (rel.startsWith("..") || isAbsolute(rel)) process.exit(0); // outside the project: scratch files are fine

const scope = rule(rel, input);
if (scope) {
  const next = agent === "lead" ? "Delegate it to the agent that owns it (AGENTS.md → Team)." : "Report the needed change to the lead instead.";
  console.error(`guard-scope: ${agent} may not write ${rel}. Scope: ${scope}. ${next}`);
  process.exit(2);
}
