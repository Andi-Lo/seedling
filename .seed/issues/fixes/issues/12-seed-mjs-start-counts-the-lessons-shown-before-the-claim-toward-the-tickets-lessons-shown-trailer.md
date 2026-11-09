---
Title: seed.mjs start counts the lessons shown before the claim toward the ticket's Lessons-shown trailer
Status: done
Blocked by: none
---

## What to build

A lesson shown before the session claims a ticket never reaches a `Lessons-shown:` trailer. `.seed/.local/recall.json` records each showing with the ticket bound at that moment, and close names only the showings recorded under its own ticket (`shownForTicket` in `memory/recall/recall.mjs`). A lesson reaches each agent once, so once a lesson is shown before the claim, the Path trigger stays silent for it during the ticket, and the ticket's own showing never happens.

easy-crit's day-planning Batch hit this. The agent opened all 11 lessons with `seed.mjs lesson` while it prepared the Batch, before its first claim. Its 4 Issues carry 12 `applied` lines, yet no close wrote a trailer, and `seed.mjs lessons` reports every lesson as never shown.

`seed.mjs start` attributes the claiming session's showings that have no ticket to the ticket it claims. Close reads them as shown while the ticket was bound, and a showing counts toward one trailer at most.

## Acceptance criteria

- [x] A lesson opened with `seed.mjs lesson` before `seed.mjs start` appears in the close commit's `Lessons-shown:` trailer.
- [x] A lesson another session opened before the claim stays out of the trailer.
- [x] A lesson shown before the first of two claims appears in the first close's trailer only.
- [x] With memory `inactive`, `seed.mjs start` leaves `recall.json` untouched.
- [x] `docs/memory.md` says which showings close names.

## Built

- `claimShown` in `memory/recall/recall.mjs` binds a session's showings that have no ticket to the ticket it claims, and returns the same store when there are none, as `rearm` and `prune` do.
- `tracker/start/start.mjs` calls it after binding the session, unless memory is `inactive`; a failure to read or write the record warns and never stops the claim.
- `close-ritual.integration.test.mjs` covers the four cases through `seed.mjs lesson`, `start` and `close`: a lesson opened before the claim, one another session opened, one before the first of two claims, and an inactive memory.
- `docs/memory.md`'s Shown-lesson record names the showings close counts.
