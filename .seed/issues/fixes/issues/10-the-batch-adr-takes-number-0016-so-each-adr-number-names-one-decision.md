---
Title: The Batch ADR takes number 0016, so each ADR number names one decision
Status: done
Blocked by: none
---

## What to build

Two ADRs share number 0014, because two branches each took the next free number:

- `docs/adr/0014-a-lesson-earns-its-place-by-being-applied.md` landed first (2026-11-05).
- `docs/adr/0014-the-batch-is-the-unit-of-work-and-review.md` landed second (2026-11-08).

"ADR 0014" therefore names two decisions. The specs and the research cite it for the lesson decision, while the code, `implement.md`, README and ARCHITECTURE cite it for the Batch decision.

The ADR that landed first keeps its number, which leaves every closed record's citation correct. The Batch ADR becomes 0016, the next free number. Every citation of the Batch decision moves with it: links by path, and bare "ADR 0014" mentions in code comments and the shipped reference.

## Acceptance criteria

- [x] `docs/adr/` holds exactly one file numbered 0014, the lesson ADR, and the Batch ADR is `docs/adr/0016-the-batch-is-the-unit-of-work-and-review.md`.
- [x] Every citation of the Batch decision reads ADR 0016: README, ARCHITECTURE, ADR 0012's superseded note, `implement.md`, and the comments in `tracker.mjs`, `claim-refusals.mjs`, `close.mjs`, `batch-ritual.integration.test.mjs` and `dist-manifest.mjs`.
- [x] No link in the repository points at `0014-the-batch-is-the-unit-of-work-and-review.md`.
- [x] Every remaining "ADR 0014" citation refers to the lesson decision.

## Built

- `docs/adr/0016-the-batch-is-the-unit-of-work-and-review.md` holds the Batch decision; `docs/adr/0014-a-lesson-earns-its-place-by-being-applied.md` is the only ADR numbered 0014.
- README, ARCHITECTURE, ADR 0012's superseded note, `implement.md`, and the comments in `tracker.mjs`, `claim-refusals.mjs`, `close.mjs`, `batch-ritual.integration.test.mjs` and `dist-manifest.mjs` cite the Batch decision as ADR 0016.

## Trackbacks

- `seed.mjs close` failed at staging: the `git mv` had already staged the rename, so `git add -- docs/adr/0014-the-batch-is-the-unit-of-work-and-review.md` found the path in neither the index nor the working tree. Committed by hand after the gate passed, with the `Ticket:` trailer, and released the session binding by hand.
- Lesson 787772bc wrong: its Correction says `git add -A -- <paths>` skips an already-staged deletion when other paths come with it. Here it still failed with the same pathspec error; staging succeeded only once the old path was left out of the list.
