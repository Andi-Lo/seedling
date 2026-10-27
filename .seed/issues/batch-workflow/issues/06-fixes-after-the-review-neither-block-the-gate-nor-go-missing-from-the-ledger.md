---
Title: Fixes after the review neither block the gate nor go missing from the ledger
Status: done
Blocked by: none
---

## What to build

Two gaps in the loop between the Batch review and `/fix`, found in the trial Batch that built #03–#05. Delivers the spec's Implementation Decisions "One review per Batch" and "Built section" in the form ADR 0012's dated note gives them.

**A reproducer waits outside the gate.** A blocking Correctness finding carries a failing test as its evidence. Left in the tree, that test fails the Stop gate on every turn until `/fix` runs. The reviewer instead writes the reproducer so the test runner reports it without failing the run: `{ todo }` in `node:test`, `xfail` in pytest, or the runner's equivalent. The finding quotes the failing output it captured. `/fix` removes the marker as its RED step, so the reproducer becomes its failing test, and the fix turns it green.

**The ledger includes post-close fixes.** A closed Issue is a record, so its `## Built` section stays as it was at close. A fix made after close, typically from the Batch review, commits with that Issue's `Ticket:` trailer. Its commit body states what it changed in Built terms (a new file, entry point, seam, or rule). An Issue's ledger entry is its Built section plus the later commits carrying its trailer. `/implement` reads both when it starts the next Issue, and the review reads both.

## Acceptance criteria

- [x] `code-review` tells the Correctness reviewer to mark its reproducer so the runner reports it without failing the run, names the marker for `node:test` and at least one other runner, and has the finding quote the captured failing output.
- [x] `/fix` removes the marker as its RED step when it starts from a review reproducer.
- [x] `/fix`'s post-close commit body states what the fix changed in Built terms.
- [x] `issue-tracker.md` defines an Issue's ledger entry as its Built section plus later commits carrying its `Ticket:` trailer, and keeps the Built section unchanged after close.
- [x] `/implement` and `code-review` read the later trailer commits beside the Built sections.
- [x] Text-contract tests pin each rule above in its section.
- [x] `npm run skills:sync`, `npm run lint`, and `npm run test:scripts` pass.

## Built

- `skills/code-review/references/correctness-axis.md` — the reproducer is marked so the runner reports it without failing the run (`{ todo }` in `node:test`, `xfail` with `strict=True` in pytest, `test.failing` in Jest, `test.fails` in Vitest) and stays an uncommitted `*.reproducer.test.*` file. The finding quotes the failing output captured before marking. Severity in `SKILL.md` says the same.
- `skills/fix/SKILL.md` — step 4: removing a review reproducer's marker is the RED step; the test then moves into the existing test file for its entry point. Step 6: a post-close commit body states the change in Built terms (files with their conventions, entry points, seams, rules), or says in one line that it changed none.
- `.seed/agents/docs/issue-tracker.md`, "The Built section": a ticket's ledger entry is its Built section plus the later commits carrying its `Ticket:` trailer, found with `git log --grep='Ticket: <ticket path>'`. The Built section stays as it was at close.
- `skills/implement/SKILL.md` ("Read once", "Each Issue") and `skills/code-review/SKILL.md` (step 3, step 5's Spec and Architecture pointers), plus `references/architecture-axis.md` step 4, read ledger entries rather than Built sections alone.
- Seam 3: the existing presence tests gain the rules, so this added no test file. `batch-review-presence.test.mjs` covers code-review and `/fix`, `implement-batch-presence.test.mjs` covers `/implement`, and `tracker-batch-rules-presence.test.mjs` covers `issue-tracker.md`.
- Placement decision: `tracker-batch-rules-presence.test.mjs`'s `sectionBody` now skips fenced code. The Built section's example contains a `## Built` line, which had cut the section short at the fence.
- Placement decision: the reproducer moves into the entry point's existing test file when adopted, because `/fix` step 4 already asks for that rather than a new file.
