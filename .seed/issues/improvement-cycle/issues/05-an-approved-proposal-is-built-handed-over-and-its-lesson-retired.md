---
Title: An approved proposal is built, handed over, and its lesson retired
Status: superseded
Blocked by: 02, 04
---

## What to build

The step that closes the cycle: an approved proposal is built in the same run, handed over through 02's hand-over, and the lesson it acted on is retired (Implementation Decisions "The build"; "Hand-over", its lesson rules; "One at a time", the decline rules; "Records", the ADR).

What the spec does not say:

- **04's closing note gates this Issue.** Start only when the note supports building, and apply the changes it names to 03's text first.
- **Rules 02 and 03 left for this Issue:** the fix route runs `/seed fix`; a lesson branch's discard and a closed pull request write the declined record; the skeptic's asks and second-reply fixes reach the top of the pull request.
- **The reference stops saying the run ends at the verdict.**

## Acceptance criteria

- [ ] "The build follows the skeptic's approval in the same run; no go-ahead is asked. `land` decides only whether the result is pushed."
- [ ] "An approved spec proposal is built by `/seed spike`'s steps 3 to 5 on the proposal's branch: commit the spec, cut and commit the Issues, work the Batch with the start gate posted as a record."
- [ ] A defect runs `/seed fix` "with the lesson as its bug description". "`/seed fix`'s guardrails hold. A stop because the fix demands design decisions continues as a spec proposal for the same candidate. Any other stop declines the candidate, with the trace as its reason."
- [ ] "The last Issue of the Batch retires the lesson through `/seed remember`: a tombstone whose reason names the guard and the line of always-loaded text for a Promoted lesson, or the fix for a retired workaround. A fix-route receipt does the same in its own close."
- [ ] "A tombstone needs every form the lesson warns about covered by the change"; "a change that covers part of them supersedes the lesson with the remainder."
- [ ] "In a project whose memory state is `local` the log is untracked, so the tombstone stays on that machine", and the reference says so.
- [ ] "A candidate that came from a consumer checkout has no lesson in seedling's log. Its pull request lists each consumer and short id the change retires."
- [ ] "The description opens with the lesson and its evidence — for a consumer's lesson the consumer, the short id, and the restatement only".
- [ ] The pull request opens as a draft while a skeptic's ask stands or a second-reply fix was applied, each "listed at the top of the pull request".
- [ ] For a lesson's branch, "`/seed improve discard` removes its worktree and branch and writes the declined record".
- [ ] "A pull request closed without merging is the maintainer's decline. The next run that meets its branch writes the declined record and names the branch, which is the maintainer's to delete."
- [ ] "An ADR records that an improvement may start from lesson evidence without a person, behind a skeptic and a merge. It narrows four written rules and says so": "ticket creation is the user's call", `/seed remember`'s "never unattended", `lesson-curation`'s rejection of promoting a lesson into a hook or a test, and the Spike's "never pushes on its own" with the glossary's "once the user has judged the result".
- [ ] "`spike-presence.test.mjs` keeps asserting the Spike's own rule", and the cycle's presence test anchors the build, the retirement, and the decline rules.
- [ ] The report names "the branch or pull request", and the reference no longer says the run ends at the verdict.

## Comments

Superseded by a redesign of the cycle: a run proposes and stops; the maintainer talks the proposal through and says go or reject; after go the build runs unattended and lands only when an acceptance test with real agents passes, with at most two fix rounds before an honest no-solution report. That design needs `eval-harness` for its acceptance tests and gets a fresh spec once `eval-harness` lands. Commit 8c754c6 removes the run flow, and the tag `improvement-cycle-v1` keeps it as prior art: the decline reasons, the miss rule, the skeptic's brief, and the lock and worktree commands.
