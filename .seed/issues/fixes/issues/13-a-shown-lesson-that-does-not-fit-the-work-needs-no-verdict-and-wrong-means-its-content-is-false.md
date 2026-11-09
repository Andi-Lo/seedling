---
Title: A Shown lesson that does not fit the work needs no verdict, and wrong means its content is false
Status: done
Blocked by: none
---

## What to build

The Path trigger ends each lesson with two choices: `applied` if it changes the work, `wrong` "if it is wrong for this work". A lesson that is correct but fires on a file it is not about, a misfire, fits neither. An agent then writes `wrong`, which sends a correct lesson to the Lesson sweep to be rewritten or retracted, or skips the line and feels it broke a rule. A prompt the agent learns to skip trains it to ignore lessons.

easy-crit hit this: reading `tests/server/ride-anyway-route.test.ts` showed lesson e8bc4236, about tests proving a response leaks nothing, and that test checks no leak. The agent skipped the verdict and later reported that it should have written `wrong`.

A misfire already has a signal: `seed.mjs lessons` sets shown against applied, so a lesson shown often and never applied stands out, and its fix is a narrower `paths` or a sharper When. So:

- The Path trigger says a lesson that does not fit this work needs no line.
- `wrong` means the lesson's content is false for work it does fit: its step fails or its claim no longer holds.
- Close's list of Shown lessons with no verdict asks for an `applied` line only where a lesson changed the work.
- The docs that define the verdicts and read the counts say the same: `docs/memory.md`, `docs/issue-tracker.md`, `CONTEXT.md`, `reference/implement.md` and `reference/fix.md`.

## Acceptance criteria

- [x] The Path trigger's text says a lesson that does not fit the work needs no line, and offers `wrong` only for a lesson whose content is false.
- [x] Close's list of Shown lessons without a verdict asks for `applied` where a lesson changed the work, and calls the rest misfires that need nothing.
- [x] `docs/memory.md` reads a lesson shown often and never applied as a call for a narrower `paths` or a sharper When.
- [x] `CONTEXT.md`'s Wrong lesson, `docs/issue-tracker.md`, `reference/implement.md` and `reference/fix.md` use the same meaning of `wrong`.

## Built

- `verdictHint` in `memory/recall/recall.mjs` offers `applied`, `wrong` for false content, and no line for a lesson that does not fit the work.
- `tracker/close/close.mjs` lists the Shown lessons without a verdict, asks for `applied` where one changed the work, and says a misfire needs nothing.
- The Lesson sweep in `reference/implement.md` gathers the lessons the Batch's `Lessons-shown:` trailers name with no `applied` line, and narrows the `paths` of one that reached a file it does not apply to; a `wrong` line still sharpens or retracts.
- `docs/memory.md`, `docs/issue-tracker.md`, `CONTEXT.md`, `reference/fix.md` and `memory/applied.mjs` give `wrong` and the shown-never-applied count the same meaning.
- `recall.test.mjs`, `dispatch.integration.test.mjs`, `close-ritual.integration.test.mjs` and `lesson-sweep-presence.test.mjs` assert the new text.
