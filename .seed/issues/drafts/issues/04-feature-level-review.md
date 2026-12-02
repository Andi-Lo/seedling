---
Title: feature level review
Status: needs-triage
Blocked by: none
---

# Handoff: a feature-level review in Seedling

## Goal

Add a step to Seedling that reviews a whole Feature once its last Issue closes: `/seed review` with the fixed point just before the Feature's first Issue and the Architecture axis forced on. Per-Batch reviews never judge the modules that earlier Batches of the same Feature created; this step does.

The work happens in the Seedling repository. Evidence lives in the easy-crit repository at `I:\workspace\easy-crit` (branch `claude/onboarding-impl-3-4-8c9d7a`, PR https://github.com/Andi-Lo/easy-crit/pull/82). Paths below without a repo prefix are Seedling's own files, as synced into easy-crit under `.claude/skills/seed/`.

## Why: the case that showed the gap

easy-crit's Onboarding Feature (`.seed/issues/onboarding/`) was built in Batches #01–#02 and #03–#04. Each Batch review passed. The owner then found `src/app/onboarding/` hard to read and refactored it by hand (easy-crit commits `aa4a348`, `114da92`): six files became four modules, the step became a discriminated union derived in one function, and two shallow files were folded in.

None of the problems were new in the last Batch, so its review could not see them:

- `staged-profile.ts` (9 lines) came from #02 (easy-crit `e04c61f`); `wellness-arrival.ts` and the implicit step (`stepOf`, which never returned the test step) came from #01.
- `reference/review-architecture.md:11` applies the deletion test only "to each new module".
- `reference/review.md:61` skips the Architecture axis when every path is `M` or `T`, which is what a later Batch on the same folder mostly produces.
- `reference/review.md:36` routes a problem that predates the diff to an `issue` verdict, never a fix.

## Why not `/seed architecture`

`reference/architecture.md` is a survey: it writes deepening candidates for a person to weigh ("strong contender", "worth exploring"). The owner wants a check that ends in verdicts (fix, ask, issue) with quoted rules, which is what `/seed review` already produces.

## The mechanism already exists

`reference/review.md` step 1: the fixed point is any SHA the user passes; step 2 rule 1: the argument `architecture` forces the axis. Run by hand on easy-crit:

```
/seed review f83e003~1 architecture
```

`f83e003` is the first commit carrying `Ticket: .seed/issues/onboarding/…`. From its parent, every file of the Feature is `A` (added), so the axis runs and the deletion test covers every module. Find it with `git log --reverse --format=%h --grep='Ticket: .seed/issues/<slug>/' | head -1`.

Measured on easy-crit: the range holds 53 commits and 59 paths; 9 commits do not mention onboarding, because other work landed in between.

## Open design questions

1. **Where the step lives:** at the end of `reference/implement.md` when the Batch closes a Feature's last non-terminal Issue, or as a review mode (`/seed review feature <slug>`), or both.
2. **Noise from interleaved commits:** limit the diff by a pathspec from the spec's `## Placement`, or to the files the Feature's `Ticket:` commits touched.
3. **Axes:** Architecture only, or all three. Correctness and Standards already ran per Batch.
4. **Verdict routing:** at Feature level the findings fork in `.claude/rules/seedling.md` asks "would this exist if this Issue had never been written?". For this step it should ask the same of the Feature, so a shallow module the Feature created is a fix inside the Feature, not an `issue`. Needs a written rule.
5. **When the Feature's PR is already open:** fixes land on that branch before merge.

## Related, out of scope here

The same investigation produced rule changes for easy-crit itself (sharpening ARCHITECTURE.md's "new responsibility gets its own file" bullet, CLAUDE.md naming and state rules, a size-split rule matching `reference/implement.md:67`). Two other candidates for Seedling were named but not designed: a cold read by a fresh agent that must state a module's steps and transitions, and tickets that name modules by what they hide instead of prescribing files.

## Suggested skills

- `seed` → `/seed grill` on the design questions above, then `/seed spec` and `/seed tickets` if Seedling tracks its own work that way.
- The `codebase-design` method (`reference/codebase-design.md`) for the deletion test and depth vocabulary the new step relies on.
- `anthropic-skills:skill-creator` if Seedling's skill text and its evals need changing together.
