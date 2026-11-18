---
Title: seed close fails when the ticket's own work removed a path with git rm
Status: done
Blocked by: none
---

## What to build

`seed.mjs close` fails partway through its git step when the ticket's own work staged a removal
with `git rm`. The ticket is left `done` on disk with its commit incomplete, and the agent recovers
by hand.

The close stages every path dirty since the claim-time baseline with one `git add -- <paths>`.
A path whose removal is already staged makes that call fail:

| Ticket work                               | `git status --porcelain` | `git add -- <path>`                                         |
| ----------------------------------------- | ------------------------ | ----------------------------------------------------------- |
| `git rm -r <dir>`                         | `D  <dir>/<file>`        | exit 128, `pathspec '<dir>/<file>' did not match any files` |
| `git rm --cached <file>`, then gitignored | `D  <file>`              | exit 1, `The following paths are ignored`                   |
| `git mv <old> <new>`                      | `R  <old> -> <new>`      | exit 128, `pathspec '<old>' did not match any files`        |

All three cases share one shape: the index already records the removal of the old path, so it
needs no `git add`. The rename case reached harness-hardening #55, which renamed 20 test files. Reproduced on git for Windows in a scratch repo; the same failure reached a
consumer repo, and seedling's own memory log records it twice as a `gotcha` (ids
`47f0ef0a-dea5-4968-8727-5e796b3663ba` and `787772bc-b829-4e9c-8e9b-03adad59a51b`), so it recurs.

The fix belongs where the close decides what to stage, not in a retry around the failing call.
An already-staged removal still counts as the ticket's work: it lands in the ticket's commit and
appears in the close's staged-paths report.

Once the fix lands, both memory entries describe a defect that no longer exists. Retract them
with `tombstone` records through `/seed remember`, naming this ticket as the reason.

## Acceptance criteria

- [x] `seed.mjs close` commits a ticket whose work ran `git rm -r <dir>`, with the removal in the ticket's commit.
- [x] `seed.mjs close` commits a ticket whose work ran `git rm --cached <file>` and added the file to `.gitignore`, with the removal and the `.gitignore` change in the ticket's commit and the file left on disk.
- [x] `seed.mjs close` commits a ticket whose work ran `git mv <old> <new>`, with the rename in the ticket's commit.
- [x] Regression tests cover all three cases through the close's staging plan and through a real git repository.
- [x] Both memory log entries are retracted with `tombstone` records.

## Built

- `pathsToAdd` in `.claude/skills/seed/scripts/tracker/close/close-plan.mjs` splits a plan's staged paths from the paths that need `git add`: a removal the index already records stays staged (it lands in the commit and the report) and is left out of the add. It follows the plan helpers' pure-function placement next to `planStagedPaths`.
- `stagedRemovals` in `.claude/skills/seed/scripts/tracker/git.mjs` reads the index's removals with `git diff --cached --no-renames --diff-filter=D -z` and `maxBuffer`, since a removed directory can list past 1 MB. `stagePaths` only runs `git add`; the exists-or-tracked filter it carried could not see an ignored file the index no longer tracks (the `git rm --cached` case).
- `close.mjs` stages through one `stagePlan` helper at both commit sites.
- Tests: three removal shapes as plan tests in `.claude/skills/seed/scripts/tracker/start/ritual.integration.test.mjs` beside the other `planStagedPaths` tests; `git rm -r` and `git rm --cached` plus `.gitignore` as real-repository closes in `.claude/skills/seed/scripts/tracker/close/close-ritual.integration.test.mjs`. The `git rm` and `git mv` single-file closes were already covered there; the `git rm --cached` close was the red case.
- `.claude/skills/seed/docs/tracker-internals.md` states the rule in Close staging.
- Memory: tombstone `f03a5794` retracts lesson `47f0ef0a` (the `git rm --cached` gotcha). Lesson `787772bc` (the `git rm -r` gotcha) carried a tombstone, `db48b0ae`, from fixes/11 before this Issue, so the second record needed no write.
- Decision: a staged removal whose path also shows as an untracked file (`git rm --cached`, file not ignored) is skipped by the add, so the removal commits and the file stays untracked and dirty; the spec names only the ignored case.

## Trackbacks

- The ticket's table lists cases 1 and 3 as failing; commit `a4252d8` (fixes/11) had already filtered them in `stagePaths`, so only the `git rm --cached` plus `.gitignore` case reproduced red.
- The Bash file-write guard blocked a `sed -i` edit; redone with the Edit tool.
