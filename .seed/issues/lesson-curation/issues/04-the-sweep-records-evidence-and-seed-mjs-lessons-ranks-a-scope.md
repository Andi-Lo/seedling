---
Title: The sweep records evidence and seed.mjs lessons ranks a scope
Status: wontfix
Blocked by: 02, 03
---

## What to build

The spec's "The sweep record", "`seed.mjs lessons <feature>`", and the ranking half of "Ranking and the cap" (user stories 15, 22, 25, and the flag half of 27 and 28): the evidence store and the read command the Lesson sweep curates from.

What the spec does not say:

- **`lessons` shows counts without caps here;** Issue 05 adds the caps.
- **The legacy-shape flag reuses Issue 02's shape check,** and each entry prints its id8 as Issue 03's digest does.
- **A `sweep` record is neither lesson nor control.** The digest skips it the way it skips anything that is not a lesson, and control resolution never sees it.
- **The new command's file needs its manifest entry in the same change.** The manifest-coverage test sees only tracked files, so it passes until the file is committed.

## Acceptance criteria

- [ ] The schema accepts a `sweep` record holding `applied` and `missed`, each an array of non-empty strings, at least one non-empty, and refuses `content`, `feature`, `tags`, or `supersedes` on it; the closed type list has seven values.
- [ ] `seed.mjs remember` writes a sweep record, expanding 8-character prefixes to full ids, and refuses an unknown or ambiguous prefix or an id that is not a live lesson.
- [ ] Evidence recorded against a lesson counts toward whichever record now holds it along its supersede chain.
- [ ] `seed.mjs lessons <feature>` prints the feature's scope and the repo-global scope, each lesson weakest first with its type, id8, times applied, times missed, date of latest evidence, dead paths, legacy-shape flag, and content; with memory `inactive` it prints one line saying so.
- [ ] Dead-path detection follows the spec's token rule, with the existence check injected into the pure module.
- [ ] The memory harness doc describes the sweep record and `seed.mjs lessons`.
- [ ] Unit tests cover the record, the evidence sums, the ranking, and dead-path detection; integration tests cover the write and the command's output.

## Comments

Closed wontfix with the scope cut that Issue 01 records: the sweep record, the evidence ranking, and Curate wait until a log outgrows its digest. Issue 03's `seed.mjs lessons` counts applied lines instead, from lines that already exist.
