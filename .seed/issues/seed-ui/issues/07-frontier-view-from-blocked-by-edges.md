---
Title: Frontier view from Blocked-by edges
Status: needs-triage
Blocked by: none
---

## What to build

The "frontier" — tickets whose blockers are all done — is a first-class concept in
`docs/WORKFLOW.md` but exists nowhere visually. The `Blocked by` edges are already in every
issue's frontmatter and in `data.json` (`blockedBy`); the only UI trace today is the
`blocked:yes` search token. Surface the frontier: a "can start now" view (open tickets whose
`Blocked by` is `none` or entirely resolved), and possibly a small per-feature dependency
graph.

Open design questions for triage: computed-only ("frontier" as a derived filter/badge on the
existing list) vs. a rendered graph; whether the resolution of `Blocked by` references reuses
the existing best-effort link parsing from ticket 03 (`blockedBySegments` in
`.seed/ui/public/logic.js`) or needs a stricter parse.

## Acceptance criteria

- [ ] TODO — filled in once the design questions are settled and the ticket is re-triaged
