---
Title: Close records Shown lessons and seed.mjs lessons counts shown, applied and wrong
Status: ready-for-agent
Blocked by: 03
---

## What to build

The spec's "Close" and "Counting" (user stories 15–19, 21's verdict line): the close commit carries the ticket's Shown lessons, and `seed.mjs lessons` sets shown against applied and wrong.

What the spec does not say:

- **The list of missing verdicts prints before the commit and never changes its outcome,** so a close that would succeed still succeeds; the `wrong` hint prints after it.
- **`/seed implement` step 5 and `/seed fix`'s Batch-review clause name the `wrong` line** beside the applied line they already ask for.

## Acceptance criteria

- [ ] `seed.mjs close` adds `Lessons-shown: <id8> …` beside `Ticket:` for every lesson recorded against the ticket, across sessions; with none, no trailer.
- [ ] Close prints the Shown lessons with no `applied` or `wrong` line in the Issue, crediting any id on the supersede chain, and commits anyway.
- [ ] After the commit, each `wrong` verdict prints a line naming the lesson and `/seed remember`.
- [ ] With memory `inactive`, close ignores `recall.json`: no trailer, no list, no hint.
- [ ] `seed.mjs lessons` reports shown, applied, and wrong per lesson, reading `Lessons-shown:` trailers from commit bodies and both verdict lines from Issues and commit bodies; never-applied lessons still sort first.
- [ ] `/seed implement` step 5, `/seed fix`'s Batch-review clause, and the tracker doc's Built format name the `wrong` line; presence tests anchor it.
- [ ] `docs/memory.md`'s "Counting use" section describes the trailer and the three counts.
- [ ] Unit tests cover the counting; `close-ritual.integration.test.mjs` covers the trailer, the list, and the `inactive` case on a scratch repository.

## Built
