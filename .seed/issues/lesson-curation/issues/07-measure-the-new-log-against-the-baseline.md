---
Title: Measure the new log against the baseline
Status: wontfix
Blocked by: 01, 06
---

## What to build

The _new_ arm and the readout of the spec's "Evaluation: the old log against the new" (user story 34), on Issue 01's fixtures and grader, unchanged.

What the spec does not say:

- **Produce the _new_ arm's log once and freeze it.** Run one Lesson sweep under this feature's rules over the _old_ arm's log and keep the result as a fixture, so all five runs read the same log.
- **A failing verdict is a halt, not a tuning task.** Report it to the user with the table; never adjust fixtures or prompts until _new_ wins.

## Acceptance criteria

- [ ] The _new_ arm's log comes from one Lesson sweep over the _old_ arm's log and is frozen as a fixture.
- [ ] Each scenario ran five times on the _new_ arm, with the prompts, fixtures, and model of Issue 01.
- [ ] The sweep check ran three times on the _new_ arm, and the grader read each run's log diff.
- [ ] The readout table holds all three arms per scenario, their digest sizes, and whether each applied line names evidence that exists.
- [ ] The closing note states the verdict against the spec's ship rule: _new_ avoids more pitfalls than _old_ on scenarios 1 and 2 without losing ground on scenario 3.

## Comments

Closed wontfix: Issue 01's baseline showed the scenarios cannot tell a better log from a worse one, as every valid run avoided its pitfall with memory and without. Real Batches, read through `seed.mjs lessons`, replace this comparison.
