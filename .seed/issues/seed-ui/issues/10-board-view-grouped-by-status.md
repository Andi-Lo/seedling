---
Title: Board view grouped by status
Status: needs-triage
Blocked by: none
---

## What to build

A board (kanban) rendering of the open statuses — columns for `needs-triage`,
`ready-for-agent`, `claimed`, and the terminal set collapsed — as an alternative to the flat
list. A `claimed` column gives at-a-glance "what is an agent working on right now", which
gets more valuable once `/orchestrate` runs batches unattended.

**Note for triage:** the founding spec (`.seed/issues/seed-ui/spec.md`, "Explicitly out of
scope") considered and rejected a kanban/per-status-tabs layout as too busy — 9 status tabs.
This ticket proposes a narrower thing (a handful of columns, statuses grouped, flat list
stays the default), but triage should consciously revisit that rejection rather than slide
past it; `wontfix` is a legitimate outcome.

## Acceptance criteria

- [ ] TODO — filled in once the design questions are settled and the ticket is re-triaged
