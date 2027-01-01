---
kind: module
status: approved
id: MOD-health
depends_on: []
implemented: true
---
# Health

## Responsibility
Tells operators and load balancers that the API process is up. Owns nothing else; no database or dependency checks.

## Interface
`GET /api/health` returns `200` with `{ "status": "ok" }`. Code: `apps/api/app/features/health/`.
