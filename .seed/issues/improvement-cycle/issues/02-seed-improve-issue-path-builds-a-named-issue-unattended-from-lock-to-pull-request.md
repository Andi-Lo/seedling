---
Title: `/seed improve <issue path>` builds a named Issue unattended, from lock to pull request
Status: done
Blocked by: none
---

## What to build

The build and hand-over half of the spec, used on Issues the maintainer names: the `/seed improve` reference with its lock, its waiting-branch rule, `keep` and `discard`, `improve.land`, and the pull request (Implementation Decisions "Building a named Issue", "Hand-over", "Stops", "One at a time", "The trigger"; Seams "Consumer config defaults", "The text contract").

What the spec does not say:

- **This Issue creates the command's reference;** 03 and 05 extend it. Until 03 lands the reference names Issue paths, `keep`, and `discard` only, and a run without arguments says so in one line (ADR 0005).
- **The source mark is needed here.** The spec lists it under "The proposal", but the stop "never writes a seedling-owned path in a consumer" must already tell seedling's repository from a consumer's, or the first named Issue built in seedling trips it.
- **No ADR yet.** `/seed implement` already reads start-gate answers "given ahead of time", so landing a named Issue from committed config lifts no Spike rule. The ADR is 05's.
- **The declined record is 03's and 05's.** A named Issue's discard writes none, and no lesson branch exists before 03.
- **Of the self-change ask's list, "the two constants" arrive with 03.**

## Acceptance criteria

- [x] `/seed improve <issue path>` "takes one or more Issue paths of one Feature, each `ready-for-agent`, and builds them as one Batch". It "runs no ranking, no proposal, and no skeptic" and "runs with memory `inactive` too".
- [x] A run takes a lock first: "a file in the main checkout's `.seed/.local/`, created exclusively, holding the run's start time, and removed when the run ends. A second run on the same machine reports the lock and stops. A lock older than a day belongs to a run that died and is replaced."
- [x] "A run does nothing while a branch with the cycle's prefix waits, locally or on `origin`. A branch waits until its pull request is merged or closed, read through `gh`, or, with no pull request, until the maintainer keeps or discards it. Ancestry does not decide".
- [x] The run "creates a worktree and a branch under the cycle's prefix, named for the Feature and the first Issue's number", and "works the Batch by `/seed implement`, with the start gate posted as a record and landing read from `improve.land`".
- [x] "A choice `/seed implement` would stop for is made, recorded in that Issue's Built section, and listed as an ask, so the pull request opens as a draft."
- [x] "The Consumer config defaults gain an `improve` section with `land`, default `false`, merged one level deep like every other section", tested as "no `improve` section reads as `land: false`, and setting it keeps every other default".
- [x] "`land` is read from the default branch's committed Consumer config when the run starts, never from the run's own worktree."
- [x] "With `land` on and a clean finish, the run pushes its branch and opens a pull request with `gh pr create`; with an ask or a blocking finding standing, `--draft`, each listed at the top of the description", which follows `/seed implement`'s end report.
- [x] "A run checks `origin` again before it pushes, and removes its own worktree and branch when another branch with the prefix is there."
- [x] "With `land` off, the run stops with the branch local and the description drafted", and "each run reports the waiting branch in one line and stops, until the maintainer keeps or discards it".
- [x] "`/seed improve keep` pushes the waiting branch and opens the pull request, and `/seed improve discard` removes its worktree and branch", "each after the maintainer confirms"; "neither takes an argument". A named Issue's "discard writes no declined record".
- [x] "Seedling's own Consumer config marks its repository as the bundle's source, which makes the Seed bundle an ordinary path there. No other repository sets the mark."
- [x] The reference carries the stops: "A Spike's stops hold", with "reaching the remote" lifted "only with `land` on"; "It never merges, never enables auto-merge, and never writes to the default branch"; "It never writes a seedling-owned path in a consumer, and never writes in another repository's checkout."
- [x] "A change to the cycle itself is an ask, so its pull request opens as a draft: the `improve` section of Consumer config, the command's reference, its presence test", "and a gate step removed or loosened."
- [x] "The run's last message is its report", "a run with nothing to do says so in one line with the reason", here a lock held or a branch waiting, and "no report file is written".
- [x] "A Harness doc section states the contract: a Host session opened in the repository with the prompt `/seed improve`, allowed to run git and node, and `gh` when `land` is on. The session's last message is the run's report, so the trigger keeps it where the maintainer reads it. It names no scheduler." It also says "on a Host without subagents every stage runs inline, in sequence".
- [x] The router's Commands table has the command's row, "`help.md` lists the command under Codebase health beside `/seed architecture`", and "the README's command table gains its row".
- [x] A presence test, after `spike-presence.test.mjs`, anchors "the stops, the self-change ask, the land rule, the lock, the waiting-branch rule, and the named-Issue rules" to the sections an agent reads them in.

## Built

- `.claude/skills/seed/reference/improve.md` — the command's reference, one flat file per Seed command (ADR 0011), with its row in the router's Commands table. Sections: Invocation, One run at a time (The lock, The waiting branch), Building a named Issue, Hand-over, Stops, The report. A run with no argument, or any argument other than Issue paths, `keep`, or `discard`, ends in one line.
- `.claude/skills/seed/docs/improvement-cycle.md` — a new Harness doc holding the trigger contract (`## The trigger`) and landing (`## Landing`); no existing doc's topic covers an unattended trigger.
- The lock is `.seed/.local/improve.lock` in the main checkout, created exclusively by a `set -C` redirect of `date`'s output, so the agent takes it with git-free shell and the Bash file-write guard allows it. No script carries the lock: the spec names no seam for it.
- The cycle's branch prefix is `improve/`; a named Issue's branch is `improve/<feature-slug>-<NN>`, created with `git worktree add` so the Host-neutral command names the branch. The waiting-branch check reads `git branch --list`, `git ls-remote --heads origin`, and `gh pr list --head`; where `gh` cannot answer, the branch waits.
- Consumer config defaults gain `improve: { land: false, bundleSource: false }` in `gate/config.mjs`, tested in `config.test.mjs`; `quality-gate-hooks.md`'s Reconfiguring list documents both keys.
- Placement decision: the source mark is `improve.bundleSource`, set in seedling's `.seed/config.json`. `fixes/09` settled `check-bundle`'s side of the same gap with a seedling-only gate step, so the mark serves the cycle alone and lives in its section.
- `scripts/lib/improve-presence.test.mjs` — after `spike-presence.test.mjs`, anchors the router row, help, README row, the lock, the waiting-branch rule, the named-Issue rules, the hand-over, the stops with the self-change ask, the report, the trigger contract, and the source mark. Listed in `MANIFEST.exclude`.
- `help.md` lists `/seed improve` under Codebase health; the README's command table gains its row.
- `scripts/lib/dist-manifest.mjs` excludes 01's `collect-candidates` files, which 01's close committed without an entry.
- Lesson b431008e applied: the new `scripts/lib/improve-presence.test.mjs` got its `MANIFEST.exclude` entry before the fast tier ran, and the tier passed with it `git add -N`'d.

## Trackbacks

- `npm run lint` failed on two unused destructured names in `config.test.mjs`; the test was rewritten as a loop over the other sections.
- The fast tier failed on `manifest-coverage.test.mjs` once 01's `collect-candidates` files were committed: 01's close ran the suite while they were untracked.
