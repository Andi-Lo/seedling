---
Title: Pipeline integration for the memory skill
Status: needs-triage
Blocked by: 05, 06
---

Type: grilling

## Question

How does the memory skill wire into seedling's existing pipeline, and where is
the boundary against the surfaces that already exist?

Consuming #05 (taxonomy) and #06 (write path), decide:

- **Integration points** — does `seed:start` surface prior learnings for the
  ticket at hand? Does `seed:close` / `/fix` append findings? Does the
  findings-rule fork (see `CLAUDE.md`) feed the log?
- **The boundary** — memory must complement, not duplicate, closure notes,
  `Ticket:` trailers, ADRs, and `CONTEXT.md` (see the map's Notes). Draw the line
  explicitly so entries don't restate what those already hold.
- **Mechanism** — new skill instructions, hooks in `.claude/settings.json`, or
  `.seed/scripts` — and what stays a manual judgment call. Includes the
  **skill-surface architecture**: one umbrella `/memory` skill vs focused
  surfaces per verb. #06 recommends focused surfaces — `/remember` (write),
  read mostly automatic per #07, `seed:memory-consolidate` (#07) and
  `seed:memory-state` (#09) as scripts — matching the repo's existing
  `consolidate-memory` / `import-memory` split. Lock it here.

Every integration point must respect the feature state (#09): `seed:start`
surfaces learnings only when active/paused/local, and appends only when not
paused/inactive.

The capstone that turns the pieces into a workflow. Blocked until #05 and #06
land.
