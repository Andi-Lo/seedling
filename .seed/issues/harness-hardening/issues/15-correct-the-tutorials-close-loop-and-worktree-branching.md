---
Title: Correct the tutorial's close loop and worktree branching
Status: done
Blocked by: none
---

## What to build

Ticket 13 stated the branching model in `docs/WORKFLOW.md` as "merge the branch back to master" and a plain "branch off master", and both misdescribe the actual practice. After a close, the real choice is: pull the next frontier ticket into a fresh session — on the same branch when it's a natural continuation, so a branch can carry several closed tickets — or open the PR, which is the review round; `done` reaches master through the merge of that PR, never a direct merge. And branching out is usually a git worktree, so the main checkout never leaves master, where the tracker lives.

Correct the phase-4 ending, the phase-3 opening, the branching diagram, the one-paragraph version, the reach-for table, and the trade-offs list to say so.

## Acceptance criteria

- [x] Phase 4 ends with the real choice: next ticket in a fresh session (same branch or new worktree) or open the PR
- [x] The branching diagram and prose show worktrees off master and PRs home, with the main checkout staying on master
- [x] The pipeline diagram carries the PR step
- [x] `npm run format` and `npm run lint` pass

## Comments

Found by the user reviewing ticket 13's deliverable after it closed — the branch this ticket was corrected on is itself a worktree carrying multiple closed tickets, which is the practice the doc failed to describe.
