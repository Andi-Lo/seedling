---
Title: A lightweight wontfix verb for triage
Status: needs-triage
Blocked by: none
---

## What to build

`seed:close` is welded to the implement ritual (stages, commits, writes trailers), so
closing a ticket any other way — chiefly `wontfix` during triage — means hand-editing
frontmatter and regenerating the index. Add a lightweight verb: `npm run seed:wontfix --
<path> ["reason"]`, batch-capable (several paths in one call), which flips `Status:`,
records the reason under `## Comments`, and regenerates INDEX.md. No commit — triage
outcomes ride whatever commit the user makes.

Stays in the CLI on purpose: seed-ui remains a read-only viewer (its founding spec's
choice, worth preserving — a viewer can't corrupt the tracker).

Open questions for triage: one verb per status (`seed:wontfix`) vs. a general
`seed:triage --set <status> <paths…>` (which would also cover `superseded` and flipping
`needs-triage` → `ready-for-agent`); whether the reason is mandatory (a wontfix with no
why is a poor record); and interaction with the AC/status PostToolUse gate from
`ticket-closure` (wontfix is already exempt there — confirm the script path doesn't trip
it).

## Acceptance criteria

- [ ] TODO — filled in once the design questions are settled and the ticket is re-triaged
