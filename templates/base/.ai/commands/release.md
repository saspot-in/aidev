# /release [version]

Goal: ship what is closed, safely. Delegate to `devops`.

1. `devops` checks gates on the release commit, sets up CI if missing, drafts the changelog from CRs closed since the last tag, and prepares the deploy. The changelog claims only capabilities with `implemented: true` from closed CRs; code from an open CR is named as such, never listed as delivered.
   Order: write `CHANGELOG.md` and commit it (`chore(release): vX.Y.Z`), run the gates on that commit, then tag that commit. The working tree is clean when the tag is made; any commit after the gates means running them again.
2. Show the human: version, changelog, deploy target, rollback plan. Pushing tags, deploying and publishing happen only after the human confirms in this session.
3. After deploy: `devops` runs the health checks from `spec/operations.md` and reports.
