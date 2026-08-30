---
Title: Memory-log viewer tab
Status: needs-triage
Blocked by: none
---

## What to build

When agent memory is active, `.seed/memory/log.jsonl` is append-only JSONL that no human can
comfortably read. Add a memory view to seed-ui: lessons grouped per feature (plus the `*`
repo-wide bucket), with superseded/tombstoned entries visually struck through or collapsed,
so the memory feature becomes inspectable instead of write-only-until-digest.

Pairs naturally with `seed:memory-consolidate`
(`.seed/issues/agent-memory/issues/17-design-and-build-seed-memory-consolidate.md`) — a
readable view of the log is how you'd decide what to promote or tombstone.

Open design questions for triage: what the view shows when memory is `inactive` or the log is
absent (the shipped default — see agent-memory ticket 21), whether it's a tab beside
Open/Closed/All or a separate route, and whether entry rendering reuses the digest formatting
from the read path.

## Acceptance criteria

- [ ] TODO — filled in once the design questions are settled and the ticket is re-triaged
