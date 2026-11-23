---
Title: The Architecture axis runs on every review unless the diff changes no structure
Status: ready-for-agent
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

- [ ] `review.md` step 2 runs the Architecture axis unless the diff changes no structure. It decides after step 3, names the command and the structural statuses `A`, `D` and `R`, excludes paths under `.seed/`, counts any change to the resolved architecture document, and states that a small diff, a docs-only change or a single Issue is no reason to skip.
- [ ] `review.md` step 2 runs the axis when a ledger Built section or `Ticket:` commit body names a split, move, new export or new seam, and when the caller passes `architecture`.
- [ ] `## Architecture` opens with one of the four decision lines, and the end report and PR description in `implement.md` carry the `Axes:` line.
- [ ] `implement.md` no longer passes `architecture` by Issue count; `review.md`'s axes list and `SKILL.md`'s router line describe the default-on axis.
- [ ] `scripts/lib/batch-review-presence.test.mjs` anchors the skip rule, and `implement-batch-presence.test.mjs` no longer anchors the two-Issue sentence.
