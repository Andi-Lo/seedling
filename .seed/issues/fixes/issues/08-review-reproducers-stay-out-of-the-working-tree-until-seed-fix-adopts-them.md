---
Title: Review reproducers stay out of the working tree until seed fix adopts them
Status: done
Blocked by: none
---

## What to build

The Correctness reviewer writes each reproducer into the shared working tree, runs it red, then marks it as an expected failure (`review.md`, Correctness axis). Between the write and the mark, the `Stop` gate sees a failing test and blocks the turn; in drafty this jammed the review until the reviewer marked its tests. The same section also asks the caller to leave the tree alone during review, which the reviewer itself breaks.

The reviewer writes no files. For each suspected bug it reports a proposed reproducer: the test path it belongs at in the repo's test layout, the test source, and the failure it expects. Such a finding is a blocking candidate. `/seed fix` already starts by writing a failing test, so it writes the proposed reproducer, runs it, and:

- **fails as expected** — the finding stands as blocking and the fix proceeds;
- **passes** — no bug; the test is deleted and the finding is dropped, reported as a false positive with the passing run as its reason.

A suspicion the reviewer cannot express as a test stays an ask, as today. The verdict step (step 7) treats a blocking candidate as a fix verdict pending reproduction.

## Acceptance criteria

- [x] `review.md`'s Correctness brief forbids writing files and asks for a proposed reproducer (path, source, expected failure) per suspected bug; the `*.reproducer.test.*` marking instructions are gone.
- [x] `review.md`'s Severity and Verdicts sections define a Correctness blocking candidate and when it becomes blocking or is dropped.
- [x] `fix.md`'s RED step writes the proposed reproducer, confirms it fails, and drops the finding when it passes.
- [x] `implement.md`'s Batch review handles a dropped candidate without halting.
- [x] The presence tests that pin the reproducer flow pin the new one.
- [x] Both host bundles carry the updated text.

## Built

- No new files. `review.md`'s Correctness axis brief writes no files and proposes each reproducer as a path, source, and expected failure; the finding is a **blocking candidate**.
- Rule: `review.md`'s Severity names the proposed reproducer as Correctness bug evidence; Verdicts defines the blocking candidate as a fix pending reproduction, dropped as a false positive when its test passes. Step 1 bars every writer from the working tree while the axes run, the axes included.
- Rule: `fix.md`'s RED step writes the proposed reproducer and runs it; a pass deletes the test and ends the invocation without a guardrail stop.
- Rule: `implement.md`'s Batch review drops a passing candidate without halting.
- ADR 0012's 2026-11-05 note records the change.
- Seam: `scripts/lib/batch-review-presence.test.mjs` pins the no-write brief, the candidate verdict, the RED step, and the no-halt drop.
