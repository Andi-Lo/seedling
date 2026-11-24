---
Title: The Architecture axis runs on every review unless the diff changes no structure
Status: done
Blocked by: 63
---

## What to build

The Architecture axis runs only when `/seed review` receives the `architecture` argument, which `/seed implement` passes for a Batch of two or more Issues (`reference/review.md` step 2; `reference/implement.md`, The Batch review). A heavy feature worked as a Batch of one never gets it, even when it adds, moves or splits files, and a split from #61's size-limit rule lands with no review of its grouping. An Issue count says nothing about structure.

The axis runs by default instead, and the reviewing session may skip it for one reason, proven by git. Issue 63 comes first: running the axis pays off only once it can quote the project's real conventions.

### What to change

- **Architecture runs unless the diff changes no structure** (`review.md`, step 2, decided after step 3 collects the ledger). Run `git diff --name-status --find-renames <fixed-point>...HEAD`. A path is structural when:
  - its status is `A` (added), `D` (deleted) or `R` (renamed or moved), and the path, or either path of a rename, lies outside `.seed/`;
  - or it is the resolved architecture document, whatever its status.

  With no structural path, skip the axis. A small diff, a docs-only change or a single Issue is no reason to skip: with a structural path, it runs. The skip targets diffs that only edit existing files.

- **The ledger can opt the axis in.** When the git rule allows a skip, the axis still runs when any Built section or `Ticket:` commit body in the ledger names a split, a move, a new export or a new seam.
- **`architecture` stays as a force-on.** The argument runs the axis whatever the diff holds.
- **The decision is recorded** as the first line under `## Architecture`, one of:
  - `ran — <n> structural paths`
  - `ran — opted in: <Issue>: <quoted Built line>`
  - `ran — requested`
  - `skipped — no structural change: <the command> lists <n> paths, all M or T, or under .seed/`

  The end report and the PR description carry an `Axes:` line naming every axis that ran and, for a skipped Architecture axis, its reason.

- **Every stale reference is updated:**
  - `review.md`'s axes list: Architecture runs unless step 2 skips it;
  - `review.md` step 1, the fixed point as "the user's argument other than `architecture`", which stays true for the force-on;
  - `implement.md`'s "Add the `architecture` argument when the Batch holds two or more Issues", deleted;
  - `SKILL.md`'s router line "plus Architecture on request";
  - `scripts/lib/implement-batch-presence.test.mjs`, which anchors the two-Issue sentence.

### Out of scope

- The merge-base `/seed implement` passes can come from a stale local default branch, which changes every axis's diff. That is pre-existing and needs its own Issue.

## Acceptance criteria

- [x] `review.md` step 2 runs the Architecture axis unless the diff changes no structure. It decides after step 3, names the command and the structural statuses `A`, `D` and `R`, excludes paths under `.seed/`, counts any change to the resolved architecture document, and states that a small diff, a docs-only change or a single Issue is no reason to skip.
- [x] `review.md` step 2 runs the axis when a ledger Built section or `Ticket:` commit body names a split, move, new export or new seam, and when the caller passes `architecture`.
- [x] `## Architecture` opens with one of the four decision lines, and the end report and PR description in `implement.md` carry the `Axes:` line.
- [x] `implement.md` no longer passes `architecture` by Issue count; `review.md`'s axes list and `SKILL.md`'s router line describe the default-on axis.
- [x] `scripts/lib/batch-review-presence.test.mjs` anchors the skip rule, and `implement-batch-presence.test.mjs` no longer anchors the two-Issue sentence.

## Built

- No new files. `review.md` step 2 is headed "Architecture: on unless the diff changes no structure" and takes the first rule that holds: requested, structural paths, opted in by the ledger, skipped. A rename prints with a score (`R100`), which the rule names so a status match reads the first letter.
- Placement decision: the decision line goes under `## Architecture`, which step 8 always prints, since it already carries the structural warnings when the axis is skipped.
- Kept current: `review.md`'s axes list, step 5's Architecture brief ("unless step 2 skipped it"), and the no-sub-agent fallback ("three passes, or two when step 2 skips Architecture"); `implement.md`'s end report gains the `Axes:` line, and its PR description carries it; `SKILL.md`'s router line; `README.md`'s close step, which named the two-Issue rule too.
- Presence tests: `batch-review-presence.test.mjs` anchors the skip rule, the opt-in, the force-on, the four decision lines, and step 8's opening line; `implement-batch-presence.test.mjs` asserts the Batch review names no Issue count and anchors the `Axes:` line; `subagent-fallback-presence.test.mjs` anchors the reworded pass count.
- Lesson 8ef6a133 applied: `scripts/lib/*-presence.test.mjs` pass 94 of 94 after the rewording, and `bin/*.test.mjs` pins none of the reworded phrases.
- Lesson 9b444efc applied: the added lines carry no transition word.

## Trackbacks

- The first presence run failed: `subagent-fallback-presence.test.mjs` pinned "two passes, or three with Architecture", a sentence the Issue did not list among the stale references.
