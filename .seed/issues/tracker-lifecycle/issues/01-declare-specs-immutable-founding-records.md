---
Title: Declare specs immutable founding records
Status: needs-triage
Blocked by: none
---

## What to build

A docs-only change: `docs/agents/issue-tracker.md` was silent on what happens to a
feature's `spec.md` after founding — no false claim to correct, just a rule to add. Give
it the founding-record rule from the `tracker-lifecycle` spec: a spec records what was
decided when the feature was founded, immutable like a closed ticket, never edited to
absorb later tickets. A later ticket that diverges from its feature's spec cites the spec
and states the divergence in its own body (precedent:
`.seed/issues/seed-ui/issues/10-board-view-grouped-by-status.md`); if triage accepts, the
ticket text or an ADR is the new decision record.

Design, settled during grilling:

- **Corrected the "two lanes" framing**, using the `State: effort|area` vocabulary ticket
  03 established: a grilling session (`/grill-with-docs` → `/to-spec` → `/to-tickets`)
  always produces a new **Effort** with a fresh spec — never reopens or extends an
  existing one. `seed:new-issue` straight into an existing feature, without a grill, is
  the legitimate no-grill path, but only into an **Area** — an **Effort** is meant to seal
  once every ticket is terminal, so hand-adding an ungrilled ticket to one defeats that.
  This replaces the original line, which wrongly named `seed:new-issue` and the
  intake/drafts bucket as the same lane; ticket 02 settled that a Draft is disposable
  scratch input, never a way to land a ticket in a feature.
- **No ADR.** Not hard to reverse (a documentation stance, no code lock-in), and the full
  reasoning — including rejected alternatives — already lives permanently in the
  `tracker-lifecycle` spec's own Background, itself now protected as an immutable founding
  record by this very rule. A separate ADR would only duplicate it.
- **No `SKILL.md` changes.** `to-spec`/`to-tickets` never claimed a spec covers every
  future ticket either — there's nothing stale in them to correct, and they already defer
  to `docs/agents/issue-tracker.md` for tracker conventions.
- **No `docs/WORKFLOW.md` changes.** It explicitly disclaims being a reference for the
  tracker's file format and points to `issue-tracker.md` for that — adding the rule there
  too would duplicate it against WORKFLOW.md's own stated scope.
- Landed as the "## Specs are founding records" section in `docs/agents/issue-tracker.md`,
  plus a new **Spec** term (and two new **Relationships** lines) in `CONTEXT.md`.

## Acceptance criteria

- [x] `docs/agents/issue-tracker.md` has a "## Specs are founding records" section stating
      the immutability rule, the cite-and-diverge precedent, and the Effort/Area-scoped
      no-grill-lane rule.
- [x] `CONTEXT.md` defines **Spec** and links it to **Feature**/**Effort**/**Area** in
      Relationships.
- [x] No changes made to `docs/WORKFLOW.md` or any `SKILL.md` — confirmed neither carries
      a stale claim to correct.
