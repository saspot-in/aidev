---
name: adekit-deliverables
description: Produce client and stakeholder deliverables (SOW, scope summary, estimate, status report) as generated views of the spec, never hand-written documents. Use when the user asks for a SOW, proposal, estimate, BRD, scope document or anything to send to a customer.
license: MIT
---

# Deliverables are views

A document sent to a customer must never disagree with the spec. So deliverables are generated from it.

- **SOW / scope:** `npm run views:sow` writes `views/sow.md` from product.md (purpose, users, non-goals, assumptions), every capability (summary, acceptance criteria, rule count, `estimate_days`), quality.md (NFRs) and all `CON-#` constraints.
- Something missing or wrong in the view? Fix the **spec** (through a CR) and regenerate. Never edit `views/`.
- Missing estimates show up in the view as "not estimated yet": ask the team for `estimate_days`, do not invent numbers.
- When a deliverable is actually sent, copy it to `archive/deliverables/<date>-<name>.md` so there is a record of exactly what the customer received. (Word/PDF export comes later; until then convert `views/sow.md` with pandoc or paste it.)
- Legal and commercial terms (price, payment schedule, liability, IP) are not in the spec. Leave placeholders and tell the user a person must write and review them.
