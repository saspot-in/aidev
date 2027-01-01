// Contract drift gate: regenerates the OpenAPI document and the TS client types, then fails if
// either differs from what was there before. Works without git; the regenerated files are left
// in place, so a failure is fixed by reviewing and committing them.
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const FILES = ["packages/contract/openapi.json", "apps/web/src/lib/api/schema.d.ts"];
const read = (f) => {
  const p = resolve(root, f);
  return existsSync(p) ? readFileSync(p, "utf8").replace(/\r\n/g, "\n") : null;
};

const before = FILES.map(read);
execSync("npm run contract:gen", { cwd: root, stdio: "inherit" });
const changed = FILES.filter((f, i) => read(f) !== before[i]);

if (changed.length) {
  console.error(`contract:check: out of date: ${changed.join(", ")}`);
  console.error("The API changed without regenerating the contract. Review the regenerated files and commit them.");
  process.exit(1);
}
console.log("contract:check: contract and client types match the API");
