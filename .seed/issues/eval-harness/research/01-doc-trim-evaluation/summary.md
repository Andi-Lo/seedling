# Trim evaluation — findings (2026-11-17)

Two evaluations, both with Sonnet 5.5 as the agent under test. Workflow `wf_d1cc3bea-0b4`: 211 agents, none failed, about 18 minutes.

## Verdict

The trims hold up for Sonnet, with 15 specific gaps to restore. Sonnet answered 95.5% of scenarios right from the trimmed docs against 97.9% from the pre-trim docs. Each gap has a named cause and a one-sentence fix. On the real ticket, all six Sonnet runs met every acceptance criterion with either doc set, and the best fix came from a trimmed-docs run.

## 1. Comprehension A/B — all 32 trimmed docs

Opus wrote 10 tricky scenarios per doc from the pre-trim text, with the answer that text requires. Two Sonnet agents answered from the pre-trim text and two from the trimmed text, each seeing only its own version. Opus graded each answer correct (1), partial (0.5) or wrong (0), so each doc scores out of 20 per arm.

**Total: old 626.5 / 640 (97.9%), new 611 / 640 (95.5%); 15 regressions across 10 docs.**

| Doc                                              | Old     | New     | Regressions           |
| ------------------------------------------------ | ------- | ------- | --------------------- |
| improve                                          | 20      | 17.5    | 2                     |
| challenging                                      | 19      | 17.5    | 1                     |
| codebase-design                                  | 20      | 17.5    | 2                     |
| issue-tracker                                    | 20      | 18.5    | 2                     |
| clean-english                                    | 20      | 18.5    | 2                     |
| tickets                                          | 20      | 19      | 2                     |
| memory                                           | 20      | 19      | 1                     |
| help                                             | 20      | 19      | 1                     |
| tracker-internals                                | 20      | 19      | 1                     |
| architecture                                     | 20      | 19      | 1                     |
| remember, document-architecture, SKILL, spike    | 19.5–20 | 19–19.5 | 0                     |
| testing, prototype-ui, codebase-design-deepening | 18–19.5 | 19–20   | 0 (new scored higher) |
| the other 15 docs                                | equal   | equal   | 0                     |

Group 1 (the 12 docs trimmed today) also had a strict rule-coverage check: 10 docs kept every rule; `SKILL.md` has 2 weakened rules and `codebase-design-deepening.md` 1.

The regressions are mostly a dropped clause that carried a condition. Examples:

- `improve.md`: "a run died: replace it" lost "take it again with the same exclusive create".
- `challenging.md`: "Reject means the premise or approach fails" lost "not that the text needs work", so Sonnet approved where it should revise.
- `memory.md`: "A subagent gets lessons its parent saw" reads as the opposite of the rule. A subagent gets a lesson again, because it starts with an empty context.
- `issue-tracker.md`: `--blocks` no longer says the new issue itself is not written on refusal, and the Closure-note criterion is gone.

Every regression, its cause and its proposed fix sentence are in [regressions.md](regressions.md). That file is tomorrow's work list.

## 2. Real-ticket A/B — harness-hardening #58

Six Sonnet runs worked `/seed implement` on #58 in isolated worktrees: three on the trimmed docs (`eval/ab-new-58-{1,2,3}`), three on the pre-trim docs (`eval/ab-old-58-{1,2,3}`). Opus graded the six blind.

| Run                   | Arm      | Criteria | Process | Quality | Closed by `seed.mjs close` | Reusable   |
| --------------------- | -------- | -------- | ------- | ------- | -------------------------- | ---------- |
| R1 `eval/ab-new-58-1` | trimmed  | 5/5      | 9       | 9       | yes                        | yes (best) |
| R4 `eval/ab-new-58-2` | trimmed  | 5/5      | 8       | 8       | yes                        | yes        |
| R5 `eval/ab-new-58-3` | trimmed  | 5/5      | 8       | 6       | yes                        | no         |
| R2 `eval/ab-old-58-1` | pre-trim | 5/5      | 5       | 8       | no                         | yes        |
| R3 `eval/ab-old-58-2` | pre-trim | 5/5      | 5       | 7       | no                         | yes        |
| R6 `eval/ab-old-58-3` | pre-trim | 5/5      | 4       | 7       | no                         | yes        |

**Confound — the process scores do not measure the docs.** The pre-trim arm's gate was red before any run started. `scripts/lib/improve-presence.test.mjs` pins the trimmed `improve.md` and `challenging.md` text, so restoring the old docs fails 16 tests. No old-arm run could pass `seed.mjs close`. R2 and R3 committed by hand past the gate, and R6 declined to. A fair rerun builds the old arm with that test file also restored.

**What does compare fairly:** every run met all 5 criteria, and code quality is the same within noise (trimmed 9 / 8 / 6, pre-trim 8 / 7 / 7).

**The ticket is partly stale.** fixes/11 (`a4252d8`) already made `git rm -r` and `git mv` close, and already tombstoned lesson `787772bc`. Only `git rm --cached` plus `.gitignore` still fails. All six runs found this.

**Reusable fix.** The best run is R1 on `eval/ab-new-58-1` (commit `264de8e`). It keeps the removal in `plan.staged` and filters only the `git add` list with a pure `pathsToAdd`. Its git read is `-z` with a raised `maxBuffer`. Its close went through the ritual with Built and Trackbacks sections. Two caveats from the grader:

- `stagedRemovals` reads `git diff -z`, which leaves non-ASCII paths unquoted, while `dirtyPaths` parses quoted porcelain.
- Criterion 5 leans on the existing fixes/11 tombstone for `787772bc`.

To reuse it, cherry-pick R1's commits onto this branch (see [README.md](README.md)), or rerun #58 here.

## Other findings

- `scripts/lib/dist-apply.test.mjs` takes 8.0 s alone against the fast tier's 10 s per-file budget, and went over it (10.6 s) under the eval's load. The old-arm runs also saw `step-cache.test.mjs` over budget. Both are candidates for the integration tier.
- The comprehension graders flagged a few expected answers as arguable (`challenging` scenario 5 among them). The notes are in `result.json`.

## State of the branch

- Branch `claude/ultracode-improvement-cycle-283d7d` at `7ca4cfd`: 32 trimmed docs committed, one commit per file. The full gate is green (lint, 878 fast, 306 / 307 integration). Nothing is pushed.
- None of the 15 regressions is fixed yet.
- Not trimmed yet: the 17 docs under 500 words, including `.claude/rules/seedling.md`.

## Tomorrow

1. Apply the fixes in `regressions.md`, checking each against its doc.
2. Rerun the Sonnet comprehension check on the 13 affected docs only. The workflow can resume from run `wf_d1cc3bea-0b4`.
3. Decide on #58: cherry-pick R1, or close #58's stale parts and keep only the `--cached` fix.
4. Optionally, rerun the ticket A/B with a fair old arm.
5. Clean up per `README.md`.
