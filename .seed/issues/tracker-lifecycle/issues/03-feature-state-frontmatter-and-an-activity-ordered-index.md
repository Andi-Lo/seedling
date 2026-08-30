---
Title: Feature State frontmatter and an activity-ordered index
Status: needs-triage
Blocked by: none
---

## What to build

Give features a lifecycle in metadata, not location. A `State:` field in each feature's
`spec.md` frontmatter — `effort` (bounded, will seal) or `area` (perennial component); an
effort whose tickets are all terminal reads as done. Existing features get the line:
`seed-ui` and `agent-memory` become `area`, the sealed ones (`harness-hardening`,
`dist-distribution`, …) become `effort`. No folders move — the rejected-archive reasoning
is in the `tracker-lifecycle` spec.

Then make `seed-index.mjs` use it so INDEX.md answers "where is work happening right now":
sort In-progress features by last activity instead of alphabetically, and split out
features whose only open tickets are `needs-triage` (nothing actionable until triaged)
from those with flowing work. "Last activity" can come from the `Ticket:` trailers already
in git history, or cheaper proxies.

Open questions for triage: exact `State:` vocabulary (is `done` a stored value or derived
from ticket statuses?); whether specs gain YAML frontmatter at all (today they have none —
`seed-validate-issues.mjs` doesn't parse specs, so validation needs extending or the field
lives elsewhere); the last-activity source (git log per feature at index time vs. file
mtimes) and its cost; and how the "Parked / awaiting triage" section interacts with the
existing Open / In progress / Done grouping.

## Acceptance criteria

- [ ] TODO — filled in once the design questions are settled and the ticket is re-triaged
