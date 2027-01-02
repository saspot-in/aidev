# /review [git range]

Goal: independent review of a change before it is verified. Range default: `<main branch>...HEAD`.

1. Run `node scripts/review-plan.mjs <range>`: it lists the reviewers round 1 requires, from the changed paths. Delegate every listed reviewer in parallel, each with the range, the CR and the slice's brief. Never skip a listed reviewer to save cost. The rules it applies:
   - `code-reviewer` always.
   - `security-reviewer` when the range touches anything an attacker can reach or that holds data: server actions, route handlers, API code, auth or sessions, input parsing, settings or env, storage or files, external calls, dependency manifests, CI or deploy config. A range that only changes UI text, styles, docs or tests skips it; the code-reviewer then also checks `security.md` and says so.
   - `ui-reviewer` when the range changes pages, components, styles or `theme.css`.
   - Round 2 and later: only the reviewers that had blockers or majors, plus any whose area the fix touched; scope is the fix range and the previous findings.
2. Wait for all reports (format: `.ai/agents/_review-format.md`). Do not edit code while reviewers run.
3. Merge the tables into the CR's `## Review` under the round number, de-duplicating findings reported twice.
4. Overall verdict: PASS only if every reviewer returned PASS. Report blockers and majors to the human in one short list; minors and follow-ups stay in the CR.
