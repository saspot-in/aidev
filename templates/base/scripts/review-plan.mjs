// Which reviewers a change needs (/review step 1), decided from the changed paths so the choice is not left to judgment.
//   node scripts/review-plan.mjs [git range]      default: <main>...HEAD
// Prints one line per reviewer with the files that require it. Pass paths after `--` to classify them without git.
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const TEST = /(^|\/)(tests?|e2e|__tests__)\/|\.(test|spec)\.[cm]?[jt]sx?$|(^|\/)(test_[^/]*|conftest)\.py$/;
const DOCS = /\.md$|^(spec|changes|archive|inbox|views|\.ai|\.claude|\.cursor)\//;
const UI = /\.(tsx|jsx|vue|svelte|html|css|scss)$|(^|\/)theme\.css$/;
// What an attacker can reach or what holds data: handlers, actions, auth, input, settings, storage, dependencies, CI.
const SECURITY =
  /(^|\/)(route|actions?|middleware|proxy|server)\.[cm]?[jt]sx?$|(^|\/)(api|server|auth|session|sessions|storage|db|lib\/env)[/.]|(^|\/)(env|settings|config)\.[cm]?[jt]s$|\.py$|(^|\/)(package(-lock)?\.json|requirements[^/]*\.txt|pyproject\.toml|Dockerfile|[^/]*compose[^/]*\.ya?ml)$|^\.github\//;

export function plan(files) {
  const code = files.filter((f) => !TEST.test(f) && !DOCS.test(f));
  const ui = code.filter((f) => UI.test(f));
  const security = code.filter((f) => SECURITY.test(f));
  return [
    { reviewer: "code-reviewer", files },
    ...(security.length ? [{ reviewer: "security-reviewer", files: security }] : []),
    ...(ui.length ? [{ reviewer: "ui-reviewer", files: ui }] : []),
  ];
}

function changed(range) {
  const git = (...a) => execFileSync("git", a, { encoding: "utf8" }).trim();
  if (!range) {
    const main = ["main", "master"].find((b) => {
      try {
        git("rev-parse", "--verify", "--quiet", b);
        return true;
      } catch {
        return false;
      }
    });
    range = `${main ?? "HEAD~1"}...HEAD`;
  }
  return git("diff", "--name-only", range).split(/\r?\n/).filter(Boolean);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dash = process.argv.indexOf("--");
  const files = dash > 0 ? process.argv.slice(dash + 1) : changed(process.argv[2]);
  for (const { reviewer, files: f } of plan(files)) {
    const shown = f.slice(0, 5).join(", ") + (f.length > 5 ? ` (+${f.length - 5})` : "");
    console.log(`${reviewer.padEnd(18)} required${f.length ? `: ${shown}` : ""}`);
  }
}
