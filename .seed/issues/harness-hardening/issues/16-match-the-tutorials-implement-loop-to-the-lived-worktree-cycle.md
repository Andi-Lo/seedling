---
Title: Match the tutorial's implement loop to the lived worktree cycle
Status: done
Blocked by: none
---

## What to build

Ticket 15 still had the implement loop's lifetimes wrong in `docs/WORKFLOW.md`: it granted each ticket a fresh branch, when in practice the worktree and its branch live for a batch — created off master once, then carrying ticket after ticket — and only the session and the claim are fresh per ticket. It also framed "next ticket" and "open the PR" as diverging paths, when the next ticket starts the same way either way (`/clear`, `seed:start`, same worktree); the only decision after a close is whether a PR gets opened in between. Verified against `seed-start.mjs`: the session binding is per-session and per-worktree, so a fresh session in the same worktree simply claims anew.

Rewrite the two-lifetimes framing into phase 3, the post-close decision into phase 4 (including that a PR tracks its branch head, so later commits join the review), redraw the branching diagram as one worktree carrying multiple sessions, make explicit that review is skipped for simple work while the acceptance-criteria check never is, and split the reach-for table's start row into batch (worktree) and ticket (`/clear` + `seed:start`).

## Acceptance criteria

- [x] Phase 3 states the two lifetimes: worktree per batch, session and claim per ticket
- [x] Phase 4 presents PR-now-or-keep-going as the only post-close decision, with the next ticket starting identically either way
- [x] The branching diagram shows one worktree carrying multiple ticket sessions, then one PR
- [x] Review is stated as skippable for simple work; the seed:close acceptance check as never skippable
- [x] npm run format and npm run lint pass
