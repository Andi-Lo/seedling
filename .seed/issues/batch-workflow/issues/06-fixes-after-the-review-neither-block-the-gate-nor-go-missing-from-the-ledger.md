---
Title: Fixes after the review neither block the gate nor go missing from the ledger
Status: ready-for-agent
Blocked by: none
---

## What to build

Two gaps in the loop between the Batch review and `/fix`, found in the trial Batch that built #03–#05. Delivers the spec's Implementation Decisions "One review per Batch" and "Built section" in the form ADR 0012's dated note gives them.

**A reproducer waits outside the gate.** A blocking Correctness finding carries a failing test as its evidence. Left in the tree, that test fails the Stop gate on every turn until `/fix` runs. The reviewer instead writes the reproducer so the test runner reports it without failing the run: `{ todo }` in `node:test`, `xfail` in pytest, or the runner's equivalent. The finding quotes the failing output it captured. `/fix` removes the marker as its RED step, so the reproducer becomes its failing test, and the fix turns it green.

**The ledger includes post-close fixes.** A closed Issue is a record, so its `## Built` section stays as it was at close. A fix made after close, typically from the Batch review, commits with that Issue's `Ticket:` trailer. Its commit body states what it changed in Built terms (a new file, entry point, seam, or rule). An Issue's ledger entry is its Built section plus the later commits carrying its trailer. `/implement` reads both when it starts the next Issue, and the review reads both.

## Acceptance criteria

- [ ] `code-review` tells the Correctness reviewer to mark its reproducer so the runner reports it without failing the run, names the marker for `node:test` and at least one other runner, and has the finding quote the captured failing output.
- [ ] `/fix` removes the marker as its RED step when it starts from a review reproducer.
- [ ] `/fix`'s post-close commit body states what the fix changed in Built terms.
- [ ] `issue-tracker.md` defines an Issue's ledger entry as its Built section plus later commits carrying its `Ticket:` trailer, and keeps the Built section unchanged after close.
- [ ] `/implement` and `code-review` read the later trailer commits beside the Built sections.
- [ ] Text-contract tests pin each rule above in its section.
- [ ] `npm run skills:sync`, `npm run lint`, and `npm run test:scripts` pass.
