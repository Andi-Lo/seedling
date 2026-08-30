---
Title: Zero-decision ticket capture
Status: needs-triage
Blocked by: none
---

## What to build

`npm run seed:capture -- "the thing"` — capture anything (an idea, a chore, a bug hunch)
with zero decisions: no feature slug, no body, no status choice. It lands as a
`needs-triage` ticket under `.seed/issues/intake/`, title only, scaffold body. Triage
happens later and separately: promote the item to a real feature (or grill it into a new
effort) or wontfix it.

Naming: `intake` / `seed:capture` are **working names**. "seedbed"/`seed:sow` was chosen
on 2026-08-30 and reverted the same day — metaphor stays out of mechanism names per
branding ticket 01, now promoted to ADR 0006
(`docs/adr/0006-brand-lives-in-the-prefix-not-the-mechanism.md`). "inbox" was rejected on
taste, "ideas" as too narrow (chores land here too). The final noun is a triage question
bounded by the ADR: technical jargon only.

This attacks the pain that pushes quick capture out of the tracker entirely: today
`seed:new-issue` demands a feature slug up front, and "which bucket? does it need a spec?"
is exactly the decision an idea-in-passing hasn't earned yet. Deferring that decision is
the fix — a fuller CLI that still asks for a feature first would not be.

Open questions for triage: the final folder and command names (see Naming above);
whether the intake bucket is a real feature folder (spec.md saying "this is the intake",
`State: area`) or a special-cased path; what "promote" mechanically does (git mv into the
target feature and renumber, vs. close-as-superseded plus fresh ticket) — this is the
load-bearing part: if promoting is clunky, the out-of-the-loop feeling just moves one
step later; whether intake items show in INDEX.md at the top, bottom, or their own
section; and whether the capture command is its own script or a thin flag on
`seed-new-issue.mjs`.

## Acceptance criteria

- [ ] TODO — filled in once the design questions are settled and the ticket is re-triaged
