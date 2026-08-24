---
Title: Add the seed-start and seed-close ritual
Status: done
Blocked by: none
---

## What to build

Finishing a ticket currently requires an agent to reconstruct this repo's conventions from git history, at the moment its context is most exhausted. In the transcript that prompted this feature, an agent spent roughly ten reasoning steps determining whether the status change belongs in the implementation commit, what a closing note should contain, whether the regenerated tracker index was its to stage, and what a commit subject looks like here — and reached a coin flip on the first of those. None of those questions need judgement. Each has one right answer for this repo.

After this ticket, work on a ticket opens and closes with one command each.

**Opening** claims the ticket, records which ticket this session owns, and prints where in the pipeline the session is. The binding is what lets the turn-ending gate distinguish an unfinished ticket from a ticket that was merely read for context — a distinction the earlier ticket-closure work explicitly gave up on for want of session state. The gate should **warn, never block**, on a missing binding: nothing forces the opening command to be run, so a forgotten start must degrade to a nudge rather than a wall.

**Closing** verifies the acceptance criteria using the existing single-ticket checker, sets the terminal status, regenerates and stages the tracker index (derived from the ticket the command just changed, so it belongs to the same logical change), stages the work, and bundles everything into one commit. Commits should carry a trailer naming the ticket — no implementation commit currently does, so nothing traces a commit back to the work it closed.

Bundling is the default because the overwhelming majority of this repo's closures are bundled, and because one commit per resolved ticket is the intent. The exception is a **Closure note** — a closure carrying information that didn't exist when the code was written, such as a deliberate deviation or verification performed afterwards. That is one concept with two surfaces, so it gets **one flag**, not two: passing it both records the note on the ticket and splits the closing commit. `CONTEXT.md` defines the term; `spec.md` has the evidence that the two surfaces are the same population.

Don't wire either command into the Skills here — that's the following ticket, and both touch the same file.

## Acceptance criteria

- [x] A command claims a ticket, records the session-to-ticket binding, and prints the session's pipeline position
- [x] The turn-ending gate warns — and does not block — when no binding exists for the session
- [x] A command closes a ticket: acceptance criteria verified via the existing checker, status set, index regenerated and staged, work staged, bundled into one commit
- [x] Closing refuses to set a terminal status when acceptance criteria are unmet, consistent with the existing gate
- [x] Closing commits carry a trailer identifying the ticket
- [x] A single flag records a Closure note on the ticket and splits the closing commit into its own commit
- [x] Both commands are covered by tests in the existing script test suite
- [x] `npm run format` and `npm run lint` pass

## Comments

Closed with two deliberate deviations from the ticket text. First, seed-close takes an optional --message: a commit needs a subject and only the implementing agent knows it, so it defaults to the ticket's Title and the zero-decision path still holds. Second, seed-check-ticket.mjs, seed-check-ticket-hook.mjs, and seed-check-ticket.test.mjs were added to the dist manifest's copy tier — a pre-existing omission, but seed-close shells out to the checker at runtime and .claude/settings.json already shipped referencing the hook, so shipping this ticket's work without them would have broken consumer repos. The exclude-pathspec bug this closure's own first run hit (git refuses to add when a named pathspec matches an ignored file) is fixed and regression-tested.
