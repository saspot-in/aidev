# /change "<request>"

Goal: any change (feature, bug, decision, removal) becomes a CR with a spec diff. No code.

1. Delegate to `analyst` with the request. A bug report from `devops` counts as a request.
2. Relay questions to the human until none are left; the analyst records the answers.
3. If architecture, modules, data, NFRs or constraints are touched: `architect` writes `## Impact` (and proposes options for any decision).
4. `npm run check` shows no spec errors.
5. Show the CR, the spec diff and the tier; ask for approval. Never approve it yourself.
