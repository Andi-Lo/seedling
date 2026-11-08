---
Title: Close records Shown lessons and seed.mjs lessons counts shown, applied and wrong
Status: done
Blocked by: 03
---

## What to build

The spec's "Close" and "Counting" (user stories 15–19, 21's verdict line): the close commit carries the ticket's Shown lessons, and `seed.mjs lessons` sets shown against applied and wrong.

What the spec does not say:

- **The list of missing verdicts prints before the commit and never changes its outcome,** so a close that would succeed still succeeds; the `wrong` hint prints after it.
- **`/seed implement` step 5 and `/seed fix`'s Batch-review clause name the `wrong` line** beside the applied line they already ask for.

## Acceptance criteria

- [x] `seed.mjs close` adds `Lessons-shown: <id8> …` beside `Ticket:` for every lesson recorded against the ticket, across sessions; with none, no trailer.
- [x] Close prints the Shown lessons with no `applied` or `wrong` line in the Issue, crediting any id on the supersede chain, and commits anyway.
- [x] After the commit, each `wrong` verdict prints a line naming the lesson and `/seed remember`.
- [x] With memory `inactive`, close ignores `recall.json`: no trailer, no list, no hint.
- [x] `seed.mjs lessons` reports shown, applied, and wrong per lesson, reading `Lessons-shown:` trailers from commit bodies and both verdict lines from Issues and commit bodies; never-applied lessons still sort first.
- [x] `/seed implement` step 5, `/seed fix`'s Batch-review clause, and the tracker doc's Built format name the `wrong` line; presence tests anchor it.
- [x] `docs/memory.md`'s "Counting use" section describes the trailer and the three counts.
- [x] Unit tests cover the counting; `close-ritual.integration.test.mjs` covers the trailer, the list, and the `inactive` case on a scratch repository.

## Built

- `.claude/skills/seed/scripts/memory/verdicts.mjs` — the verdict and trailer patterns (`VERDICT_LINE`, `verdictsIn`, `shownIn`) and `planCloseLessons`, close's trailer ids, missing verdicts, and wrong lessons. Test beside it.
- `tracker/git.mjs`'s `buildCommitMessage` takes `lessonsShown` and writes `Lessons-shown:` as a second trailer line under `Ticket:`.
- Entry point: `close.mjs` reads the ticket's Shown lessons after the gate passes, prints those without a verdict, puts the trailer on the commit that carries the ticket file — the closure commit when `--note-file` splits the close in two, so a ticket counts once — and prints a `/seed remember` line per `wrong` verdict after the commit. Its `closeLessons` reads nothing while memory is `inactive` and falls back to no lessons if anything is unreadable, so memory never stops a close.
- `applied.mjs` counts shown and wrong beside applied, reading through `verdicts.mjs`; `formatLessons` adds `shown N, wrong N` to each line and "never shown" to the header. `lessons.mjs` widens its `git log --grep` to both verdicts and the trailer.
- Text: `/seed implement` step 5, `/seed fix` step 6, and the tracker doc's Built format name the `wrong` line; `docs/memory.md` describes the trailer, close's list, and the three counts.
- Lesson b431008e applied: `verdicts.mjs` and `verdicts.test.mjs` were intent-added before the suite ran.
