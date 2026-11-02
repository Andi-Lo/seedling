---
Title: seed close fails when the ticket's own work removed a path with git rm
Status: ready-for-agent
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

- [ ] `seed.mjs close` commits a ticket whose work ran `git rm -r <dir>`, with the removal in the ticket's commit.
- [ ] `seed.mjs close` commits a ticket whose work ran `git rm --cached <file>` and added the file to `.gitignore`, with the removal and the `.gitignore` change in the ticket's commit and the file left on disk.
- [ ] `seed.mjs close` commits a ticket whose work ran `git mv <old> <new>`, with the rename in the ticket's commit.
- [ ] Regression tests cover all three cases through the close's staging plan and through a real git repository.
- [ ] Both memory log entries are retracted with `tombstone` records.
