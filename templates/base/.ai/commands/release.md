# /release [version]

Goal: ship what is closed, safely. Delegate to `devops`.

1. `devops` checks gates on the release commit, sets up CI if missing, drafts the changelog from CRs closed since the last tag, and prepares the deploy.
2. Show the human: version, changelog, deploy target, rollback plan. Pushing tags, deploying and publishing happen only after the human confirms in this session.
3. After deploy: `devops` runs the health checks from `spec/operations.md` and reports.
