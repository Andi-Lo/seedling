---
Title: Declare specs immutable founding records
Status: needs-triage
Blocked by: none
---

## What to build

A docs-only change: `docs/agents/issue-tracker.md` (and the spec-touching parts of
`docs/WORKFLOW.md`) currently imply that a feature's `spec.md` covers every ticket in the
folder. Replace that implied contract with the founding-record rule from the
`tracker-lifecycle` spec: a spec records what was decided when the feature was founded,
immutable like a closed ticket, never edited to absorb later tickets. A later ticket that
diverges from its feature's spec cites the spec and states the divergence in its own body
(precedent: `.seed/issues/seed-ui/issues/10-board-view-grouped-by-status.md`); if triage
accepts, the ticket text or an ADR is the new decision record.

Should also name the two lanes explicitly: grills always produce new efforts with fresh
specs, and `seed:new-issue` / the intake bucket is the legitimate no-grill lane into an
area — not
a violation of spec coverage, because coverage is no longer promised.

Open questions for triage: whether the rule lands as a section in `issue-tracker.md` or
also as a short ADR (it reverses a design assumption), and whether the skills'
`SKILL.md` files need a matching line or the docs suffice.

## Acceptance criteria

- [ ] TODO — filled in once the design questions are settled and the ticket is re-triaged
