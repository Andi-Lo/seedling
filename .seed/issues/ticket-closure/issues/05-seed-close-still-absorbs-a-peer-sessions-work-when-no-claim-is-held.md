---
Title: seed:close still absorbs a peer session's work when no claim is held
Status: needs-triage
Blocked by: none
---

## What to build

`seed:close` stages with `stageAll` (`git add -A -- .` plus a short exclude list,
`.seed/scripts/lib/seed-git.mjs`), so it commits everything dirty rather than everything the
closing ticket did. The one guard against that — `planCloseGuard` in
`.seed/scripts/lib/seed-close.mjs`, fed by `findLiveForeignClaim` in `seed-session.mjs` — refuses
only when some _other_ session id holds a ticket with no `closedAt`. On 2026-08-30 a peer session
that had never run `seed:start` was invisible to it, and the close swept the peer's in-flight work
into `286b3f3` under agent-memory ticket 20's `Ticket:` trailer: roughly 200 of that commit's 300
changed lines belong to a ticket that never touched them. A session drafting a spec and tickets
never calls `seed:start`, so "no claim" is the normal shape of that peer, not an oversight.

Ticket 04 makes such a commit visible the second it happens. This ticket is about not making it.

### Decision: scope what close stages, using a claim-time baseline

Record `dirtyPaths(root)` into the session record at `seed:start`. At close, stage what has changed
_since_ that baseline plus the ticket's own bookkeeping, and leave the baseline paths alone —
reporting them rather than committing them.

Nothing refuses. There is no clock, no freshness window, no threshold to tune, and no
false-refusal mode. `stagePaths` already exists in `seed-git.mjs` and close already uses it for the
`--note-file` closure commit, so the primitive is in place; what changes is which set of paths the
_work_ commit gets.

Its limit is stated plainly and is not a defect to be fixed later in this ticket: it covers dirt
that predates the claim, not a peer who starts writing after it. That is roughly half the observed
incident. No in-tree mechanism can attribute a path that appeared mid-ticket, which is why
worktree-per-session stays the documented practice — ticket 04 writes it into `docs/WORKFLOW.md` —
rather than being made redundant by this change.

### Why the alternatives were rejected

**A heartbeat plus a freshness window — rejected.** The direction was worth weighing, because the
objection ticket 04 recorded against it turned out to be wrong: 04 says a claimless session's
`updatedAt` is _sporadic_, but the store is stamped exactly once, ever. `seed-session-hook.mjs`
writes only on `buildSessionWarning`'s `unbound` branch, reachable only while
`store.sessions[sessionId]` is absent — once `markNudged` has written a record with no `ticket`,
nothing writes again. A claimed session is no better off: `updatedAt` moves at `bindSession` and
`closeBinding` and nowhere else. It is not an unreliable signal, it is an unwritten one, and the
`Stop` hook that would write it already runs every turn.

It was rejected anyway, for a reason detection cannot fix. Refusal is **symmetric**.
`planCloseGuard` refuses on _peer is live_ **and** _tree holds unrelated dirty paths_, and both
halves are true for both sides at once when two sessions share a tree — so each refuses the other,
and committing your own paths does not clear it, because the peer's are still dirty and still
unrelated. That deadlock exists today; it is rare only because it needs both sessions to have run
`seed:start`, and the observed incident is exactly the case where one had not. A freshness window
makes it common and adds two modes the current guard lacks:

- **Livelock.** A per-turn stamp means each session refreshes the other's window by working. Mutual
  refusal lasts as long as both sides are productive.
- **It times out into the original bug.** The window is the only thing that ever releases the block,
  so it releases when one session goes idle — and that idle session is the one whose uncommitted
  work the other then sweeps. "First to close wins" becomes "last to stay awake wins": the same
  absorption, delayed, behind a guard that reads as protection.

The problem was never detecting the peer. Detection alone cannot decide who yields.

**The same baseline spent on refusing instead of on staging — rejected.** It has a better release
than a window (someone commits the paths, rather than a clock expiring against whoever stopped
working), but it is still a refusal, so it still needs manual coordination to clear, and it buys
nothing over scoping the stage: identical data, identical coverage, worse ergonomics.

**Worktree tooling — not this ticket.** Isolation makes the failure unrepresentable rather than
detectable, and is the better answer where it is available. It is out of scope here because nothing
can enforce it — `/orchestrate` deliberately runs every subagent in one tree — so it belongs as
practice, which ticket 04 already documents, not as this ticket's code change.

### Shape

- The solo path stays bit-identical where it matters: claim with a clean tree and the baseline is
  empty, so everything is staged, exactly as today. Behaviour differs only when the tree was
  _already_ dirty at `seed:start`, which is the case worth changing.
- That difference must be visible, never silent. A close that leaves paths uncommitted says which,
  and why ("dirty before this ticket was claimed"). This is ticket 04's output with one more line
  rather than a second reporting channel — 04 does not block this ticket, but landing it first
  means there is an existing place for the line to go.
- A path that was dirty at claim time and that this ticket then legitimately edits is **not**
  staged, and is reported. Wrongly withholding costs one command; wrongly absorbing is the bug.
  Same trade ticket 23 made ("a stopped close is recoverable, a mislabelled commit is not"),
  applied per-path instead of to the whole close.
- Both `stageAll` call sites in `.seed/scripts/seed-close.mjs` are affected — the `--note-file` work
  commit and the plain one. The closure commit already uses `stagePaths` and is unchanged.
- `git add -- <path>` stages deletions, so a scoped stage still records removals; this is the one
  place path-scoped staging is easy to get wrong, so it wants its own test.
- The baseline is written at `seed:start` and read at close. `bindSession` already writes the
  record, so this adds a field rather than a new write path, and `pruneSessions` (14 days) is
  unaffected.
- `planCloseGuard`, `findLiveForeignClaim`, the cruft guard, and
  `scripts/lib/foreign-claim-parity.test.mjs` are all left exactly as they are. That is an intended
  outcome, not an omission.
- `nextIssueNumber` (`seed-tracker.mjs`) allocating by `readdirSync(issuesDir)` means two worktrees
  filing a ticket pick the same number (`d70d285`). Real, pre-existing, independent of this ticket —
  it wants its own ticket and must not ride along here.

### Retriage: does the residual gap disqualify D on its own?

D closes the "peer was already dirty before this ticket's claim" half of the incident and leaves the
"peer starts writing after the claim" half exactly as open as it is today: a claimless peer's
mid-ticket file has no baseline entry, so `(current dirty) − (baseline)` cannot tell it apart from
the ticket's own new work, and it gets staged regardless. That is not a corner case this ticket
missed — it is the limit stated above — but on reflection it changes the ticket's value rather than
just its scope: a code change that visibly closes only about half of a real incident, while the
other half recurs exactly as before, may not be worth the added surface on its own. The acceptance
criteria and `Status` below are written for D and are stale until this is resolved.

## Open Questions

- **Is D worth building alone, given it leaves the mid-ticket half open?** — undecided. Options on
  the table: (a) ship D anyway as a partial mitigation, leaning on worktree-per-session (approach B)
  for the other half exactly as documented in `docs/WORKFLOW.md`; (b) make B a stronger requirement
  rather than documented practice — e.g. something in `seed:start` that steers toward a fresh
  worktree instead of only naming the practice — so the code carries more of the guarantee; (c)
  leave this ticket unbuilt until an approach exists that covers both halves, keeping D's reasoning
  (and the rejected alternatives' reasoning) as the reference point for whoever retriages this next.

## Acceptance criteria

- [ ] `seed:start` records the tree's dirty paths into the session record as a claim-time baseline
- [ ] A close no longer commits paths that were dirty at claim time, in the plain path and in the
      `--note-file` work commit alike — including a baseline path the ticket itself later edited
- [ ] Every path close declines to stage is reported, with the reason, as part of the existing
      close output
- [ ] With a clean tree at claim time, close behaves exactly as today — same commit contents, same
      message, same trailer, no new prompt or flag — asserted so the single-editor path cannot
      regress
- [ ] Two sessions working one tree can both close, in either order, neither blocked by the other
      and neither committing the other's pre-claim paths. Asserted as a test: this is the property
      that ruled out the heartbeat approach
- [ ] A file deleted during the ticket is still staged as a deletion by the scoped stage
- [ ] Staged-set selection is a pure function over (baseline, current dirty set, bookkeeping paths),
      unit-tested in `.seed/scripts/lib/seed-ritual.test.mjs` beside the existing `planCloseGuard`
      cases, covering: empty baseline, baseline overlapping the ticket's own bookkeeping, a
      deletion, and a path dirty at claim that the ticket itself later edits
- [ ] `docs/agents/issue-tracker.md`'s staging paragraph no longer says staging "sweeps in
      everything dirty", and describes what close now stages and what it reports instead
- [ ] This ticket adds no new refusal, flag, or prompt, ships no worktree tooling, and does not
      touch `nextIssueNumber` — the existing cruft and foreign-claim guards are unchanged and
      `foreign-claim-parity.test.mjs` passes untouched
- [ ] `npm run format`, `npm run lint`, and `npm run test:scripts` pass
