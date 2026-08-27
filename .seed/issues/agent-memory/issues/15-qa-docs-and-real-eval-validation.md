---
Title: QA docs and real-eval validation
Status: needs-triage
Blocked by: 10,11,12,13,14
---

## What to build

Deliberately left thin: its job is to validate the shipped feature against real evals once the rest exists — the guardrail actually catching real secret shapes, the digest actually surfacing correctly across a real multi-session run, state transitions behaving on a real clone — not to restate the other tickets' acceptance criteria.

`Status:` is `needs-triage` rather than `ready-for-agent`, since there's nothing checkable to hand an agent yet; it gets filled in and re-triaged once 10–14 are done.

## Acceptance criteria

- [ ] Update documentation with new agent memory feature
- [ ] TODO — filled in once 10–14 are done and re-triaged to `ready-for-agent`/`ready-for-human`

## Blocked by

- 10 — State toggle and storage bootstrap
- 11 — Schema validation and secret guardrail wired into the Stop gate
- 12 — The remember write path
- 13 — Digest read path wired into seed:start
- 14 — Write-seam nudges in implement and fix
