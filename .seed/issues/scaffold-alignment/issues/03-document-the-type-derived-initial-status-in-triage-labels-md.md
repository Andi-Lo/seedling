---
Title: Document the type-derived initial status in triage-labels.md
Status: ready-for-agent
Blocked by: 01
---

## What to build

Update `docs/agents/triage-labels.md`'s `claimed`/`resolved` rows (or add a short note near the table) documenting that a freshly-charted, unclaimed wayfinder ticket doesn't get its own status — it starts at the ordinary `needs-triage` or `ready-for-agent` role, chosen by the ticket's `Type:` (HITL types default to `needs-triage`, `research` defaults to `ready-for-agent`), per [Add wayfinder ticket scaffolding to seed-new-issue.mjs](01-add-wayfinder-ticket-scaffolding-to-seed-new-issue-mjs.md). This keeps `triage-labels.md` the single reference for what every `Status:` value means, rather than splitting that knowledge across two docs.

## Acceptance criteria

- [ ] `triage-labels.md` states the type-derived default for fresh wayfinder tickets
- [ ] The note cross-references `docs/agents/issue-tracker.md`'s "Wayfinding operations" section rather than duplicating its wording
- [ ] `npm run format` / `npm run lint` pass (docs-only change, but keep the gate green)
