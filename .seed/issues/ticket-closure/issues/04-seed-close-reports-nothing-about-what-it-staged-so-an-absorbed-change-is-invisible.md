---
Title: seed:close reports nothing about what it staged, so an absorbed change is invisible
Status: ready-for-agent
Blocked by: none
---

## What to build

`seed:close` stages with `stageAll`, which is `git add -A -- .` plus a short exclude list, so it
commits everything dirty in the tree rather than everything the closing ticket did. It then prints
the ticket, the status change, and the commit subject — and says nothing at all about which files it
just committed.

That silence is the part worth fixing. Make `seed:close` report the paths it staged.

### Why only this, and not a guard

`harness-hardening/issues/23-seed-close-never-absorbs-another-agents-changes.md` already built the
guard for this, deliberately and with tests. It refuses when `.seed/.sessions.json` shows a **live
foreign claim** and the tree holds dirty paths outside the closing ticket's own bookkeeping, and it
chose refusal over attribution on the reasoning that still holds: _"a stopped close is recoverable,
a mislabelled commit is not."_

On 2026-08-30 the guard did not fire, and a close absorbed a peer session's in-flight work — the
`scratch-ui` → `seed-ui` rename, six new tickets, and two `.seed/ui/` edits — into agent-memory
ticket 20's commit (`286b3f3`), under ticket 20's `Ticket:` trailer. Roughly 200 of that commit's
300 changed lines belong to a ticket that never touched them. It was pushed before anyone noticed,
so it stays: rewriting shared history to correct attribution is the worse trade.

The guard missed because its detector recognises only a session **mid-claim** (`ticket` set, no
`closedAt`). The peer had no claim at all — the session store shows it active with no ticket bound,
which is what a session drafting a spec and tickets looks like, since that path never calls
`seed:start`.

Extending the detector to cover claimless sessions was considered and rejected. A claimless session
only touches the store when a particular hook happens to fire, so its `updatedAt` is sporadic rather
than a heartbeat — an unreliable signal bolted onto a reliable one, bought at the cost of false
refusals on the single-editor path ticket 23 explicitly protected as "fast and quiet". Guard #2
would buy the next collision shape and miss the one after it.

The real cause was process, not a missing rule: too much concurrent work on one branch. Concurrent
sessions belong in their own worktree or branch, where separate working trees make the failure
unrepresentable instead of merely detectable. That has its own cost here — `nextIssueNumber` numbers
tickets by scanning the local directory, so two worktrees filing a ticket pick the same number, and
`INDEX.md` diverges in both (see `d70d285`). Those costs are loud and fixable at merge time, which
is the opposite of a mislabelled commit, so the trade still favours isolation. It is a practice to
document, not a rule for the tooling to enforce.

What reporting adds that neither covers: it holds regardless of anyone's branch discipline, has no
false-positive mode to tune, and would have surfaced this incident in the same second it happened.

### Shape

Print the staged paths as part of the existing close output, after the commit succeeds. The
`--note-file` path makes two commits and should report both. `dirtyPaths` in `seed-git.mjs` is the
nearest prior art for shelling out to `git status --porcelain`; reading the staged set wants the
equivalent for `git diff --cached --name-only`, captured before the commit that clears it.

Keep it terse — the single-editor path is the common one and prints a handful of files. A long list
is itself the signal worth seeing, so do not truncate it away to nothing.

## Acceptance criteria

- [ ] `seed:close` prints the paths it committed, as part of its existing output rather than behind
      a flag.
- [ ] The `--note-file` two-commit path reports the paths of both commits, attributed to the right
      one.
- [ ] The path list is read from what was actually staged, not inferred from the ticket or from a
      pre-commit `git status` that a later step could change.
- [ ] Tests cover a close that commits only the ticket's own bookkeeping and a close that commits
      additional files, asserting the reported list matches the commit's contents in both.
- [ ] `docs/WORKFLOW.md` notes that concurrent sessions belong on their own worktree or branch, and
      says plainly that `seed:close` stages the whole dirty tree — so a shared branch means one
      session's work can land in another's commit.
- [ ] No new refusal, flag, or prompt is added: the single-editor path behaves exactly as today
      apart from the extra output.
