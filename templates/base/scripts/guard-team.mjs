// Keeps the lead delegating to this project's agents (.claude/agents/*.md), never to a plugin or
// built-in agent with a similar name: those lack the project's rules and the write guard (guard-scope.mjs).
// Claude Code PreToolUse hook on Agent|Task, declared in .claude/settings.json; reads the tool call from stdin.
// Exit 0 = allowed, exit 2 = blocked with the reason on stderr.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const READ_ONLY = ["Explore"]; // built-in search agent: cannot write, so it cannot bypass a scope

let call = {};
try {
  call = JSON.parse(readFileSync(0, "utf8") || "{}");
} catch {
  process.exit(0);
}
const name = call.tool_input?.subagent_type;
if (!name) process.exit(0);

const root = resolve(process.env.CLAUDE_PROJECT_DIR ?? call.cwd ?? process.cwd());
const dir = join(root, ".claude", "agents");
const team = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)) : [];
if (!team.length || team.includes(name) || READ_ONLY.includes(name)) process.exit(0);

console.error(
  `guard-team: "${name}" is not a project agent and lacks this project's rules and write guard. ` +
    `Delegate to one of: ${team.join(", ")} (or Explore for read-only search).`,
);
process.exit(2);
