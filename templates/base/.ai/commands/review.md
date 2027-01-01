# /review [git range]

Goal: independent review of a change before it is verified. Range default: `<main branch>...HEAD`.

1. Delegate in parallel, each with the range, the CR and the slice:
   - `code-reviewer` always,
   - `security-reviewer` always,
   - `ui-reviewer` when the range changes pages, components, styles or `theme.css`.
2. Wait for all reports (format: `.ai/agents/_review-format.md`). Do not edit code while reviewers run.
3. Merge the tables into the CR's `## Review` under the round number, de-duplicating findings reported twice.
4. Overall verdict: PASS only if every reviewer returned PASS. Report blockers and majors to the human in one short list; minors and follow-ups stay in the CR.
