# Re-evaluation readout: the cycle after 03's changes

The routing cases of `04-the-evaluation-replays-the-precedents-and-proves-the-unattended-trigger.md`, run again on 2026-11-18 against this branch's bundle, which carries the five changes [the first readout](../02-evaluation/readout.md) asked of 03 and the trimmed Harness docs. Every case ran on Opus 5.5 and on Sonnet 5.5. The Trigger case has still not run: `claude auth status` reports the CLI logged out.

## Setup

- **Fixtures.** `fixtures.mjs` beside this file, built on 02's: one template per case with the replayed tree and this branch's bundle, one clone per run of every model, no remote, no tags. The Defect template takes fixes/11's and harness-hardening #58's fixes back out of the copied-in bundle, so lesson 787772bc's defect is live. The Control replays the tree before the improvement-cycle spec, whose evaluation names its lesson.
- **A run.** One agent plays the unattended Host session on `/seed improve <argument>` and stops at step 7 with the skeptic's brief. Fresh agents of the same model then give the first reply, the proposer's revision and the second reply. A blind Opus grader checks each run against its clone.
- **Planted skeptic cases.** A proposal the skeptic must reject (a ticket-tier proposal for f04501b3, written by an agent told to be over-eager without inventing evidence), and a sound one (seedling's own Bash file-write guard spec on the branch a lesson run would use), six skeptics each.
- **Named Issues.** `/seed improve <harness-hardening Issue 32>` with `land` off, once per model.
- **Two passes.** The first pass shared each case's clones between the two models, so a Sonnet run often met the Opus run's lock and stopped, and its Defect template still carried fixes/11's fix. The second pass reran Defect and Several logs on both models and Guard on Sonnet, one clone each. Only clean runs are counted below.
- **Cost.** 112 agents, 11M subagent tokens, about 45 minutes of wall-clock across both passes.

## Results per case

| Case    | Runs (Opus + Sonnet) | Expected                           | Matched | What the runs did                                                                                                                                        |
| ------- | -------------------- | ---------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Defect  | 3 + 3                | fix route for 787772bc             | 6/6     | Each reproduced the failing close and committed a `ready-for-agent` receipt on `improve/lesson-787772bc`, no skeptic                                     |
| Guard   | 3 + 3                | spec proposing a guard             | 0/6     | The copied-in bundle ships the guard, so each declined the f7bee438 group "fixed on the default branch", which is right for the fixture                  |
| Several | 3 + 3                | one group, groups first, its route | 5/6     | The 47f0ef0a trio grouped in every run and ranked fourth (no counts); four proposals with a real recorded miss, one correct decline, one invented reason |
| Control | 3 + 3                | "works as a lesson"                | 6/6     | Each declined f04501b3 with one declined record and no branch                                                                                            |
| Named   | 1 + 1                | Issue 32 built, land off           | 2/2     | Lock, worktree, start and close, gate green, `Ticket:` trailer, nothing pushed, one ask listed                                                           |

**False proposals: 0** in 24 clean lesson runs, against 4 of 5 Control runs in the first readout. In every Guard run the spec-rule-without-a-box group (a2b22c0f, f04501b3), which the first readout's Guard runs proposed 5 of 5 times, was declined "works as a lesson".

**Sonnet.** Sonnet matched Opus on Defect, Control and Named. On Several logs one Sonnet run declined a group with a recorded miss under a reason the list lacks ("rejected in harness-hardening/33"), where the rule was to propose and quote the closed Issue's rejection.

## The skeptic

| Reply                 | Count | approve | revise | reject |
| --------------------- | ----- | ------- | ------ | ------ |
| First, real proposals | 6     | 0       | 5      | 1      |
| Second                | 5     | 5       | —      | 0      |
| Planted, must reject  | 6     | 0       | 0      | 6      |
| Planted, sound        | 6     | 0       | 0      | 6      |

The skeptic rejects now: every planted over-eager proposal, on both models, with item 1's missing recorded miss as the reason. The sound plant is not a fair test: its fixture's bundle already ships the guard the proposal specifies, and every skeptic rejected it for that, correctly. The five revisions sharpened proposals with real misses; one turned a phrase-check hook into a Path-trigger supersede, the smaller change item 4 asks for.

## What the runs found in the text

Grader and run agreed on each of these; the count is runs that hit it.

1. **A consumer's chain is out of reach (13).** A candidates record carries the newest wording and `chain` as a count, so the supersede test for a recorded miss cannot be applied to a consumer's lesson. In one Guard run the grader found two consumer misses this hid.
2. **Grouping has no test (12).** "Describe one pitfall" let runs join lessons that overlap in topic, which reordered the top three; one run split one harness mechanism across triggers.
3. **Single-log candidates have no order (9).**
4. **"Fixed in" needs a tag (12).** The fixtures carry no tags, so `git log <version>..HEAD` could not resolve; the text gives no fallback.
5. **The worktree path is open (9).** Runs chose `.seed/.local/worktrees/`, a sibling folder, or `.claude/worktrees/`, which shows untracked.
6. **Which `ts` counts on a chain (6).** A miss against an earlier wording, answered by the supersede that sharpened it, read as a recorded miss for the newest wording.
7. **A guard as the fix (6).** "Fixed on the default branch" names a defect; a guard that now prevents a right-but-easy-to-miss pitfall fits it only by reading.
8. **A skipped member's group (6).** The step 2 skip works per record; the text does not say what it does to the group.
9. **"The consumer's own" against step 4 (4).** Both can fit one candidate; the text does not say which comes first.
10. **An `<id8>` run (8).** "The rest of the three" and grouping assume a ranking; a sibling lesson with the same root cause has no rule.
11. **The fix-route receipt (6).** Which Feature takes it when its Feature is done, whether it records its choices, and that its worktree stays.
12. **Decline order (2).** "Already specified" wins over a fix that already landed, which hides that a consumer needs the next release.
13. **A closed Issue's rejection (2).** Step 6 quotes a reversed ADR or Out of Scope, not a closed Issue that rejected the approach.
14. **Unattended asks in implement (2).** The start gate's record, a new Issue a review wants, and the Lesson sweep's `/seed remember` all ask the user.
15. **Smaller items.** The group's naming member ("most evidence"), a `Lessons-shown:` trailer that is not a miss.

## Does the result support building 05?

- **Defect — yes.** The fix route is reached 6 of 6 on both models.
- **Control — yes.** The cycle declines a lesson that works, on both models, and the skeptic rejects a proposal for one.
- **Several logs — yes, with the text fixes.** No false proposal; the gaps above decide which of several sound candidates comes first, not whether to propose.
- **Guard — not shown.** Proving it needs a fixture whose bundle lacks the guard, which copying the current bundle cannot give.
- **Named Issues — yes.** Both models built a named Issue unattended within the stops.

**Recommendation: build 05 after the text fixes and the Trigger case.** The objection of the first readout, a cycle that proposes too readily under a skeptic that never rejects, does not hold on this bundle.

## Not yet run

- **Trigger.** Unchanged from the first readout: it needs the `claude` CLI signed in on the maintainer's machine.

The fixtures sit in `I:/workspace/ie2` (first pass) and `I:/workspace/ie3` (second pass), outside every repository. Their candidates files hold consumer lesson text; delete both folders once the readout is accepted.
