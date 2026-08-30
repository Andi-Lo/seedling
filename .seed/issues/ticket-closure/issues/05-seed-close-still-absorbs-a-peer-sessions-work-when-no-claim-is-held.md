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

### What the code says about the direction 04 set aside

04 records that extending the detector to claimless sessions was rejected because such a session
touches `.seed/.sessions.json` only when a hook happens to fire, so `updatedAt` is sporadic rather
than a heartbeat. The store is worse than sporadic, and for a fixable reason: it is stamped exactly
once, ever. `seed-session-hook.mjs` writes only on `buildSessionWarning`'s `unbound` branch, and
that branch is reachable only while `store.sessions[sessionId]` is absent — once `markNudged` has
written a record with no `ticket`, the function returns silent and nothing writes again. A claimed
session is no better off: `updatedAt` moves at `bindSession` and `closeBinding` and nowhere else.
`updatedAt` is not an unreliable signal; it is an unwritten one, and the `Stop` hook that would
write it already runs on every turn.

That finding stands on its own and is why the heartbeat direction was worth weighing at all. It is
not why the heartbeat direction should be taken — see below.

### Refusal is symmetric, and symmetry has no winner

Every approach that answers "a peer is active" with "refuse to close" inherits a shape the existing
guard already has. `planCloseGuard` refuses on _peer is live_ **and** _tree holds unrelated dirty
paths_. Both halves are true for both sides at once when two sessions work one tree, so each
refuses the other. Committing your own paths by hand does not clear it: the peer's paths are still
dirty and still unrelated, so you stay blocked until the _peer_ acts.

This deadlock exists today. It is rare only because it needs both sessions to have run
`seed:start`, and the observed incident is precisely the case where one had not.

Widening liveness to a freshness window makes it common instead of rare, and adds two failure modes
the current guard does not have:

- **Livelock.** A `Stop`-hook stamp on every turn means each session refreshes the other's window by
  working. Mutual refusal lasts exactly as long as both sides are productive.
- **It times out into the original bug.** The window is the only thing that ever releases the block,
  so it releases when one session goes idle for the window's length — and that idle session is the
  one whose uncommitted work the other then sweeps. "First to close wins" becomes "last to stay
  awake wins": the same absorption, delayed, behind a guard that reads as protection.

Note the asymmetry between refusal shapes. A window-based refusal is released by a clock, so it
resolves against whoever stopped working. A refusal keyed to facts about paths (approach C) is
released by someone committing those paths, so it resolves against whoever is ready first — still
manual coordination, but with an exit that a human can take deliberately. Approaches that do not
refuse at all (B, D) have neither problem.

### Approaches weighed

- **A — heartbeat the session store, and make "live" a freshness window.** Stamp `updatedAt` from
  `seed-session-hook.mjs` on every `Stop` for every session, claim or no claim, then define liveness
  as "another session id stamped within the window". Catches the exact shape that got through, and
  closes the stale-abandoned-claim gap ticket 22 named as out of scope — but it is the one approach
  here that has all three failure modes above, and it also refuses closes under `/orchestrate`,
  where ticket 22 records the orchestrating parent editing the tree while a subagent works.
  **Not recommended.** Kept on the record because the reasoning that killed it is the point: the
  problem is not detecting the peer, it is that detection alone cannot decide who yields.
- **B — isolation: make worktree-per-session cheap enough to be the default.** Ship the creation
  half of what `scripts/reap.mjs` already tears down, and remove its one real cost:
  `nextIssueNumber` (`seed-tracker.mjs`) allocates by `readdirSync(issuesDir)`, so two worktrees
  filing a ticket pick the same number — allocate instead from a counter under
  `git rev-parse --git-common-dir`, the one directory every worktree of a repo shares. Makes the
  failure unrepresentable rather than detectable — separate working trees cannot sweep each other,
  and there is nothing to deadlock — at the cost that nothing enforces it: `/orchestrate`
  deliberately runs every subagent in one worktree, so `seed:start` cannot simply refuse a second
  session in a tree.
- **C — claim-time dirt baseline, used to refuse.** Record `dirtyPaths(root)` into the session
  record at `seed:start` and refuse at close, naming any path that was already dirty when the ticket
  was claimed, foreign claim or not. No liveness heuristic and no clock, at the cost of catching
  only dirt that predates the claim; a peer that starts writing after it is swept exactly as today,
  which is half of the observed incident. Still a refusal, so it still needs the manual exit above.
- **D — claim-time dirt baseline, used to _scope staging_ (recommended).** Same data as C, spent
  differently: instead of refusing on paths that were dirty at claim time, exclude them from what
  close stages. `stagePaths` already exists in `seed-git.mjs` and close already uses it for the
  `--note-file` closure commit, so the primitive is in place; the change is which set of paths the
  work commit gets. Nothing refuses, so nothing deadlocks, there is no window and no clock, and
  there is no false-refusal mode to tune. The paths left behind are exactly what ticket 04 prints,
  so the two compose instead of competing. Its limit is C's limit and must not be undersold: it
  covers dirt that predates the claim, not a peer who starts after it.

**D is recommended, with B as the practice that covers what D cannot.** D is the largest reduction
available for a single behaviour change in one function, it reuses two helpers that already exist,
and it fails safe — worst case is today's behaviour for a subset of paths, never a block and never a
mislabelled refusal. It is explicitly not a complete answer: no in-tree mechanism can attribute a
path that appeared mid-ticket, which is why B stays the documented practice and why 04's
`docs/WORKFLOW.md` criterion still matters.

### Shape

- The solo path must stay bit-identical where it matters: claim a ticket with a clean tree and the
  baseline is empty, so `dirty now` minus `∅` is everything, exactly as today. The behaviour only
  differs when the tree was _already_ dirty at `seed:start` — which is the case worth changing.
- That difference is a real semantic change and needs to be visible, not silent. A close that leaves
  paths uncommitted must say which and why ("dirty before this ticket was claimed"), which is 04's
  output with one extra line rather than a new reporting channel.
- Both `stageAll` call sites in `.seed/scripts/seed-close.mjs` are affected — the `--note-file` work
  commit and the plain one. The closure commit already uses `stagePaths` and is unchanged.
- `git add -- <path>` stages deletions, so a baseline-scoped stage still records removals correctly;
  worth a test, since this is the one place path-scoped staging is easy to get wrong.
- The baseline is written at `seed:start` and read at close. `bindSession` already writes the record;
  this adds a field to it rather than a new write path, and `pruneSessions` (14 days) is unaffected.
- Leaving `planCloseGuard`, `findLiveForeignClaim`, and the cruft guard exactly as they are is a
  legitimate outcome of this ticket. D does not need them widened, and
  `scripts/lib/foreign-claim-parity.test.mjs` keeps passing untouched — including its
  `nudge-only entry from another session` case, which asserts a claimless peer is not live.

## Acceptance criteria

Written at the behaviour level, so they survive triage picking a different approach than D.

- [ ] A close no longer commits paths that were already dirty when the ticket was claimed, in the
      plain path and in the `--note-file` work commit alike
- [ ] Any path close declines to stage is reported, with the reason, as part of the existing output
- [ ] With a clean tree at claim time, close behaves exactly as today — same commit contents, same
      message, same trailer, no new prompt or flag — asserted so the single-editor path cannot
      regress
- [ ] Two sessions working one tree can both close, in either order, without either being blocked by
      the other and without either committing the other's paths that predate its claim. Asserted as
      a test, because this is the property that ruled out approach A
- [ ] Staged-set selection is a pure function over (baseline, current dirty set, bookkeeping paths),
      unit-tested in `.seed/scripts/lib/seed-ritual.test.mjs` beside the existing `planCloseGuard`
      cases, covering: empty baseline, baseline overlapping the ticket's own bookkeeping, a deletion,
      and a path dirty at claim that the ticket itself later edits
- [ ] `docs/agents/issue-tracker.md`'s staging paragraph describes what close now stages, in place of
      "everything dirty"
- [ ] `npm run format`, `npm run lint`, and `npm run test:scripts` pass

## Open Questions

- **Spend this ticket on D (scoped staging) or B (isolation)?** — recommended default: D, because it
  holds without anyone remembering a practice and it protects the one tree the harness cannot
  isolate, `/orchestrate`'s. B remains worth doing and is already written into 04's
  `docs/WORKFLOW.md` criterion as the practice; the question is only what this ticket's code change
  is.
- **A path dirty at claim that this ticket then legitimately edits — stage it or not?** — recommended
  default: do not stage, and report it. Wrongly withholding is recoverable in one command; wrongly
  absorbing is the bug. This is the same "a stopped close is recoverable, a mislabelled commit is
  not" trade ticket 23 already made, applied to paths instead of to the whole close.
- **Does anything still refuse?** — recommended default: no. The cruft guard and the existing
  live-foreign-claim refusal stay exactly as they are; D adds no refusal of its own. Worth
  confirming, because it means two sessions can now both close cleanly and each will have left the
  other's pre-claim paths behind — which is the intended outcome, not a missed guard.
- **`nextIssueNumber` collides across worktrees today** (`readdirSync(issuesDir)` is per-tree), which
  is a pre-existing bug independent of this ticket — see `d70d285`. Fold the
  `git rev-parse --git-common-dir` fix into B if B is chosen, or give it its own ticket. It should
  not ride along with D.
