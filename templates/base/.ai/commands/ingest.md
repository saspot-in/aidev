# /ingest [file]

Goal: customer input in `inbox/` becomes one CR with a spec diff. No code. Team guide: `.ai/agents/README.md`.

1. Delegate to `analyst` with the file (or every file in `inbox/`, one CR per coherent change).
2. Relay the analyst's questions to the human, record the answers, send them back. Repeat until the analyst has none.
3. If the analyst reports architecture, modules, data, NFRs or constraints are touched: delegate to `architect` for the CR's `## Impact`.
4. Check each ingested file moved to `archive/sources/SRC-###-<name>` and is listed in the CR's `sources` (`analyst.md` step 6); if not, `git mv` it yourself. Then `npm run check` shows no spec errors and `inbox/` is empty.
5. Show the human: CR path, spec diff by ID, proposed tier, impact. Ask for approval. Only the human sets `status: approved`.
