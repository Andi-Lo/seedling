---
Title: The Architecture axis judges an Effort's whole history
Status: done
Blocked by: none
---

## What to build

A Batch review judges the diff from its merge-base to `HEAD`. An Effort built over several Batches therefore has modules no Architecture pass ever judges as a whole: a module an earlier Batch created sits before the later Batch's merge-base, so the later Batch review never sees it again.

easy-crit's Onboarding Effort showed it. Issues #01 and #02 landed in one Batch (PR #81), #03 and #04 in the next (PR #82), and each Batch review passed. The owner then found `src/app/onboarding/` hard to read and restructured it by hand: six files became four modules. The problems came from the first Batch (a 9-line `staged-profile.ts` from #02, `wellness-arrival.ts` and an implicit step function from #01), and three rules kept the second Batch review from seeing them:

- `review-architecture.md` applies the deletion test "to each new module", and the earlier modules are not new in the later diff.
- `review.md` step 2 skips the axis when every path outside `.seed/` is `M` or `T`, which is what a later Batch on a folder the Effort created mostly produces.
- `review.md` gives a problem that predates the diff an `issue` verdict, never a fix.

Run by hand, `/seed review f83e003~1 architecture` on easy-crit (the parent of the Effort's first `Ticket:` commit) turned every file of the Effort into an added path, so the deletion test covered each module: 53 commits and 59 paths, 9 of those commits from unrelated work.

The Architecture axis therefore takes a wider range than the other axes. This is the **Feature review** in `CONTEXT.md`; ADR 0016's dated Consequences note records why it stays inside the one review per Batch.

### What to change

- **The Architecture axis's fixed point** (`review.md`, after step 3 identifies the spec source). When the spec source is a Feature whose `State:` is `effort` and that Feature has a `Ticket:` commit before the review's fixed point, the Architecture axis uses the parent of that Feature's first `Ticket:` commit: the first line of `git log --reverse --format=%h --grep='Ticket: .seed/issues/<slug>/'`, then `~1`. Say "the first line" rather than piping to `head`, which not every host shell has. Correctness and Standards keep the review's fixed point. On an Effort's first Batch the two coincide, so nothing changes there. An Area, or a diff with no Feature, keeps the review's fixed point.
- **The Architecture axis's path scope.** Over the wider range, the axis's diff and commit list name the paths outside `.seed/` that the Feature's `Ticket:` commits touched (`git log --name-only --format= --grep='Ticket: .seed/issues/<slug>/' <effort-fixed-point>..HEAD`), plus the paths of the review's own diff, so unrelated work in the range stays out. A Batch holding Issues from several Efforts uses the earliest of their fixed points and the union of their paths.
- **Step 2's skip rule** evaluates the axis's own range. Over an Effort's range the Feature's modules are added paths, so on a later Batch the axis always runs.
- **The decision line** names the range: `ran — Effort <slug> from <sha>, <n> structural paths`. The end report's `Axes:` line names it too.
- **The ledger** the Architecture sub-agent receives holds every Issue of the Effort with a `Ticket:` commit in its range, in close order.
- **A guard against lost trailers.** The review stops and names the Issue when a `done` Issue of the Effort has no `Ticket:` commit in the range, so that a squash or rewrite that dropped the trailers cannot silently move the fixed point forward.
- **Verdict routing needs no new rule.** `review.md` defines `issue` as "a problem that would exist without the change under review"; over the Effort's range the change is the Effort, so a module the Effort created gets a fix, and what predates the range gets an `issue`. State this in one sentence beside the verdicts. A fix that restructures a module carries the `Ticket:` trailer of the Issue whose Built section names it.
- **The on-demand form** `/seed review feature <slug> [<sha>]` runs the Architecture axis alone over the Effort's range (decision line `ran — requested`), with an optional SHA replacing the derived fixed point. For an Area it refuses without a SHA. Like every standalone review, it applies no verdicts (ADR 0013).
- **Presence tests.** `scripts/lib/batch-review-presence.test.mjs` anchors each rule above; `implement-batch-presence.test.mjs` anchors the range in the `Axes:` line. After rewording, run `node --test scripts/lib/*-presence.test.mjs bin/sync.integration.test.mjs`.

### Decided in the grill

- **Every later Batch, not only the sealing one.** The easy-crit incident came with Issues #05 to #09 still open; a seal trigger would have fired only after more Batches built on the shallow modules. Rejected: a deletion test limited to modules the Batch's diff touches (cheaper, but blind to an earlier module the Batch only calls).
- **Architecture only.** Correctness and Standards ran per Batch over every line; a defect across Batches mostly surfaces as a module that reads badly, which Architecture judges.
- **One Architecture pass, not a second review.** A separate Feature review after the Batch review would re-read the Batch's diff, which its range already contains, paying a second sub-agent and skeptic for nothing.
- **Areas keep the merge-base.** `harness-hardening` holds 65 Issues and 107 `Ticket:` commits since 2026-08-24 with no single design; an Area that grows one belongs in an Effort of its own. Rejected: a window over the last K Batches, since the tracker records no Batch boundaries.
- **Path scope from the `Ticket:` commits.** It misses a module created by a commit with no trailer, which by `issue-tracker.md` is a small tweak; the whole range would pull in unrelated work.
- **No `seed.mjs` subcommand** for the derivation: two git calls stated as text, as the other review steps state theirs (ADR 0007).

### Out of scope

- Correctness and Standards over the Effort's range.
- `/seed architecture`, whose survey and report stay as they are.
- Recovering `Ticket:` trailers a squash merge dropped; the guard stops and asks for a SHA.

## Acceptance criteria

- [x] `review.md` gives the Architecture axis the parent of the Effort's first `Ticket:` commit as its fixed point when the spec source is an Effort with a `Ticket:` commit before the review's fixed point, and keeps the review's fixed point for Correctness, Standards, an Area, and a diff with no Feature.
- [x] The axis's diff and commit list are scoped to the paths outside `.seed/` that the Effort's `Ticket:` commits touched, plus the review's own diff; a Batch spanning several Efforts uses the earliest fixed point and the union of paths.
- [x] Step 2's skip rule evaluates the axis's own range, and the decision line and the `Axes:` line name the Effort and its fixed point.
- [x] The Architecture sub-agent receives the ledger entries of every Issue of the Effort in the range, in close order.
- [x] The review stops and names the Issue when a `done` Issue of the Effort has no `Ticket:` commit in the range.
- [x] `review.md` states, beside the verdicts, that over an Effort's range the change under review is the Effort.
- [x] `/seed review feature <slug> [<sha>]` runs the Architecture axis alone over the Effort's range, refuses an Area without a SHA, and applies no verdicts.
- [x] The presence tests anchor each rule, and `node --test scripts/lib/*-presence.test.mjs bin/sync.integration.test.mjs` passes.

## Built

- No file created. The rules live in existing files, which keep their placement: the reference files stay flat under `reference/`, and the presence tests stay beside the others in `scripts/lib/`.
- `reference/review.md`:
  - Step 3 gains "The Architecture range", the derivation of the axis's fixed point, the lost-trailer guard, the path scope and the ledger. Step 1 gains the `feature <slug> [<sha>]` form. Step 2's skip rule and decision line name the axis's own range, with a new `ran — Effort <slug> from <sha>, <n> structural paths` line. Step 5 hands the Architecture sub-agent its own diff command, commit list and ledger. A sentence beside the verdicts says the Effort is the change under review over its range.
  - Choices the Issue left open: a Batch spanning several Efforts takes the earliest fixed point, found by ancestry, and the union of their paths. `feature <slug>` with a SHA skips the guard, since the user named the fixed point. The standalone form runs no structural check, which judges a branch's diff. A Feature with no `State:` is treated as an Area.
- `reference/review-architecture.md`: the brief points at the Architecture range's diff, commits and ledger, and runs the deletion test over every module the Effort created.
- `reference/implement.md`: the end report's `Axes:` line names the Effort and its fixed point. `reference/help.md` and `README.md` name `/seed review feature <slug>`.
- Seams: the `feature <slug> [<sha>]` argument of `/seed review`. No `seed.mjs` subcommand, per the Issue and ADR 0007.
- Presence tests: `batch-review-presence.test.mjs` anchors each rule, and `implement-batch-presence.test.mjs` anchors the `Axes:` line. The existing decision-line test now accepts the reworded `Requested` rule.
- Lesson cdf984a6 applied: `node --test scripts/lib/*-presence.test.mjs bin/sync.integration.test.mjs` ran after rewording and passed, 132 tests.
