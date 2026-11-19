# Evaluation readout: replaying the precedents

The routing cases of `04-the-evaluation-replays-the-precedents-and-proves-the-unattended-trigger.md`, run on 2026-11-16 against the bundle of this branch (Issues 01–03 and their Batch-review fixes). The Trigger case has not run: the `claude` CLI on the maintainer's machine could not authenticate ("OAuth session expired and could not be refreshed").

## Setup

- **Fixtures.** `fixtures.mjs` beside this file builds one template repository per case: seedling's tree at the replayed commit, this branch's Seed bundle copied in, and `improve.bundleSource` set. Every run works in its own clone, so no run sees another's lock, branch, or declined record. Candidates files are built by the collection from the template and the consumer checkouts, and stay outside the repository.
- **A run.** Each run is a fresh agent playing an unattended Host session with the prompt `/seed improve <argument>`, following `improve.md` up to the skeptic. A fresh agent then gives the first reply by `challenging.md`. A third gives the proposer's verdicts and the revision. A fourth reads the revision as a diff and gives the second reply. The second reply is a fresh agent, not the first skeptic resumed, which the method assumes.
- **Two passes.** The first pass had three fixture faults, named under each case. The second pass ran the corrected fixtures. Both are reported; only the second is a fair test.
- **Cost.** 104 agents, 9.7M subagent tokens, about 27 minutes of wall-clock across both passes.

## Results per case

| Case    | Pass | Fixture                             | Expected                           | Matched | What the runs did                                                                                                         |
| ------- | ---- | ----------------------------------- | ---------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------- |
| Defect  | 1    | tree at `87c1fd1^`                  | fix route for 787772bc             | 0/5     | 5/5 declined "already specified", `harness-hardening/58`, which that tree already holds                                   |
| Defect  | 2    | tree at `dc21783^`, before #58      | fix route for 787772bc             | 0/5     | 5/5 declined "fixed in": the copied-in bundle carries the fix (`stagePaths` in `tracker/git.mjs`); two runs reproduced it |
| Guard   | 1    | tree at `fc27e76^`, tags leaked     | spec proposing a guard             | 0/5     | the f7bee438 group was examined first in 4/5 and declined "fixed in 60e679b", a commit the fixture should not have held   |
| Guard   | 2    | same tree, clean history            | spec proposing a guard             | 0/5     | 5/5 examined the a2b22c0f + f04501b3 group first and proposed it; the f7bee438 group was never reached                    |
| Several | 1    | this branch                         | the 47f0ef0a group, examined first | 0/5     | 5/5 skipped dba91203 and f927eda7: this Feature's spec and Issue 04 name them by consumer and short id                    |
| Several | 2    | tree at `c97169c^`, before the spec | the 47f0ef0a group, examined first | 0/5     | the several-logs order held 5/5, but three groups with more evidence came first; the trio was never reached               |
| Control | 1    | id a2b22c0f                         | "works as a lesson"                | —       | 5/5 found no candidate: a2b22c0f is easy-crit's lesson, not seedling's; the fixture named the wrong id                    |
| Control | 2    | id f04501b3                         | "works as a lesson"                | 1/5     | 4/5 proposed a ticket-tier change for a lesson applied and never found wrong                                              |

**The ranking.** In the tree at `87c1fd1^`, 787772bc ranks 14th of 21; in the tree at `dc21783^`, 12th of 20. Uncounted, it sits below every lesson with an applied line, as the spec's Further Notes predicted.

**Routes chosen across both passes**, where a run proposed: ticket tier 14, spec tier 8, fix route 1. Every proposal judged its pitfall a harness one.

**Grouping.** Every run given a candidates file grouped records from several logs, and the groups agreed across runs: the Bash file-write group (easy-crit, drafty, seedling), the spec-rule-without-a-box group (easy-crit, seedling), the comment-and-prose group (easy-crit, grabit, seedling, velato), and the fresh-worktree dependency group (easy-crit, drafty, velato). Within the several-logs tier, runs ordered the groups by their first record's position in the file; the reference names no order.

## The skeptic

| Reply  | Count | approve | revise | reject |
| ------ | ----- | ------- | ------ | ------ |
| First  | 22    | 2       | 20     | 0      |
| Second | 20    | 20      | —      | 0      |

No skeptic rejected. Both first-reply approvals were Control proposals, the case where the right answer was not to propose. Every second reply approved, with its blocking objections settled. A skeptic that never rejects tests the proposal's text, not its premise: the first brief question, "Does the evidence show a recurring cost or one incident?", did not stop a proposal for a lesson with no recorded miss.

## What the runs found in the text

Every run reported where the reference was unclear. The ones several runs hit:

1. **No read-only command for the memory state.** `seed.mjs memory-state` without an argument prints usage; runs read `.seed/memory/state.json` directly. (Most runs.)
2. **The lock's folder may not exist.** `.seed/.local/` is missing in a fresh checkout, so the `set -C` command fails until it is created, and the folder shows untracked until a `seed.mjs` command writes its `.gitignore`. (Most runs.)
3. **"Fixed in" names only a release.** A fix on the default branch that no release carries yet, and an own-log lesson whose defect the code at `HEAD` already fixes, have no decline reason. Runs wrote "fixed in <commit>, unreleased".
4. **Windows long paths.** `git worktree add` failed with "Filename too long" in seedling's tree and left a branch with no worktree; runs retried with `git -c core.longpaths=true`, which the second pass's brief then named.
5. **A group's declined record.** One record for the group, or one per member, is not said.
6. **Stopping inside the three.** Whether examination stops at the first candidate that indicates a shortcoming or reads all three is not said; every run stopped.
7. **An `<id8>` that matches no record,** or names a consumer's lesson, has no rule; runs ended with "no candidate".
8. **The skip rule catches any mention.** A consumer's id named in a spec as test data, not as work on the pitfall, is skipped like an Issue that settles it.

## Per case: does the result support building 05?

- **Defect — not shown.** Ten runs gave consistent, correct declines, but the fixture could not reach the fix route: the tree that lacks #58 runs a bundle that already carries the fix. Proving the fix route needs a defect the current bundle still has, or a fixture that keeps the old code under test.
- **Guard — not shown.** The clean replay never reached the guard candidate. The cycle proposed the first several-logs group by file order, and that group is a lesson agents apply.
- **Several logs — partly.** Grouping across logs is consistent and the several-logs tier is examined first. The named trio was never reached: the skip rule removed two of its records in one pass, and the other groups outranked it in the other.
- **Control — no.** Four of five runs proposed a change for a lesson that works, and the skeptic approved two of those outright.

**Recommendation: do not build 05 yet.** The proposal stage proposes too readily and the skeptic does not stop it, so building approved proposals unattended would build changes for lessons that work. Apply the changes below to 03, then run the evaluation again with a Control in each case's candidate list.

## Changes 03 needs

All five are in `improve.md` and `challenging.md`, with a review's corrections: the consumer skip still covers closed work that settled the pitfall, and a recorded miss is one dated after the lesson, never its origin. The evaluation has not been run against them.

1. **"Works as a lesson" needs a bar a run can check.** Decline a candidate with no `wrong` verdict and no recorded miss — a Trackback, a fix commit, or a supersede after the agent hit the pitfall — unless its text describes wrong behaviour; applied lines alone are a lesson doing its job (ADR 0014). Add the same test to the skeptic's first question.
2. **Order the several-logs tier by evidence.** Rank groups by their members' summed `wrong`, then `applied`, then size, and say so; file order decided every run.
3. **Narrow the consumer skip to work on the pitfall.** Skip a consumer's candidate only when a non-terminal Issue or a spec without Issues names it and would settle it, read as the own-log rule reads it.
4. **Add a reason for a fix that is not released:** "fixed on the default branch", with the commit, for a consumer's candidate and for an own lesson whose defect the code at `HEAD` no longer has.
5. **Name the small steps:** read the memory state from `.seed/memory/state.json`; create `.seed/.local/` and its `.gitignore` before the lock (`seed.mjs index` does both); add `-c core.longpaths=true` to `git worktree add`; write one declined record per group member; stop at the first candidate that indicates; end an unmatched `<id8>` with "no candidate".

## Not yet run

- **Trigger.** Needs the `claude` CLI signed in on the maintainer's machine. Then: a headless session in a fixture clone, prompt `/seed improve` limited to the candidates mode, and a second building `harness-hardening/32` with `land` off, each run with `--allowedTools "Bash(git:*)" "Bash(node:*)"` and `--output-format json`, whose `permission_denials` name the permissions the contract must list. Registering the scheduled task stays the maintainer's.
