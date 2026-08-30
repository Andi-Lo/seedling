---
Title: seed:close still absorbs a peer session's work when no claim is held
Status: ready-for-agent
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

`286b3f3` is itself an ancestor of `master` with no merge commit in its history — it landed as a
plain commit directly on the trunk checkout, not inside a worktree carved out for ticket 20's
implementation. `docs/WORKFLOW.md`'s Phase 3 says implementation happens "in a worktree for the
batch," and its own trade-off table names the exception plainly: tickets and specs land on
master, and everything else is a worktree. The incident is what it looks like when that split
doesn't hold — both sessions were writing into the one checkout the tracker itself expects to stay
reserved for drafting. That is a second fact about the incident worth building from, not just the
first half already covered below.

### Decision: D scopes what close stages; a claim-time worktree check closes the rest

**D — a claim-time dirty-paths baseline, used to scope staging.** Record `dirtyPaths(root)` into
the session record at `seed:start`. At close, stage what has changed _since_ that baseline plus the
ticket's own bookkeeping, and leave the baseline paths alone — reporting them rather than
committing them. Nothing refuses. There is no clock, no freshness window, no threshold to tune, and
no false-refusal mode. `stagePaths` already exists in `seed-git.mjs` and close already uses it for
the `--note-file` closure commit, so the primitive is in place; what changes is which set of paths
the _work_ commit gets.

D's limit is real and unchanged from the prior draft: it scopes paths dirty _before_ this ticket's
claim, not a peer who starts writing _after_ it. `(current dirty) − (baseline)` cannot tell a peer's
mid-ticket file from this ticket's own new work, because neither has a baseline entry — both get
staged, exactly as today. No baseline, no matter how it is recorded, can fix that; the set it
compares against is fixed at claim time by construction.

**Closing the other half needs a different kind of fix: make the tree the peer would have written
into not be this one.** Two working trees are physically disjoint — `dirtyPaths(root)` run from one
worktree's directory cannot see a file sitting in another's, no matter what either session does or
when. That is not a detector with a blind spot; it is a fact about the filesystem, which is why
worktree-per-session was already the answer of last resort in the prior draft. What was missing was
whether the tooling could make that the _default_ shape instead of a documented courtesy — and the
incident's own shape says where: the peer and the ticket-20 close were not in "different worktrees
that happened to collide" (impossible), they were in the _same one_, because nothing stopped an
implement session from claiming and closing directly on the trunk checkout that `docs/WORKFLOW.md`
already reserves for drafting.

So: ship D for the pre-claim half (unchanged from the prior draft, already fully speced below), and
add a claim-time structural check — `seed:start` refuses to bind a ticket when the current
directory is the repository's _main_ worktree, rather than a worktree carved out for this work.

- `scripts/lib/reap.mjs`'s `listWorktrees` already parses `git worktree list --porcelain` and notes
  (in its own comment) that "the first stanza is always the main worktree" — that comment is
  accurate and is the check this needs: `repoRoot(cwd) === listWorktrees(cwd)[0].path`. `.seed/` and
  `.claude/hooks/` don't share code across their bundle boundary (see `foreign-claim.mjs`'s own
  comment on why `findLiveForeignClaim` is duplicated rather than imported) — the same convention
  applies here, so `.seed/scripts/lib/seed-git.mjs` gets its own small `listWorktrees` /
  `isMainWorktree`, not an import from `scripts/lib/reap.mjs`.
- `git worktree add` itself is already exercised in this repo, in `scripts/release-template-branch.mjs`
  (checks out or creates a branch into a scratch worktree, replaces its content, commits, removes
  it) — so "provision a worktree from a script" is a proven pattern here, not a new one.
- `seed-start.mjs` cannot itself call `EnterWorktree` — that is a Claude Code session-level tool,
  not something available to a plain Node script (also invoked outside Claude Code, per
  `docs/agents/quality-gate-hooks.md`'s Caveats). What it _can_ do is what `isResolvedStatus`
  refusal already does two lines above in the same file: fail loudly, in one exit, before writing
  anything, naming the concrete fix — call `EnterWorktree` (inside Claude Code) or run
  `git worktree add ../<repo>-<slug> -b claude/<slug>` (anywhere else), then re-run `seed:start`
  from there.
- This is a refusal on **claim**, never on **close** — a ticket already claimed before this ships,
  or a finding closed inside the worktree it was found in (`docs/WORKFLOW.md`'s documented
  exception), is unaffected. Only binding a _new_ claim from the main worktree is refused.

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

The problem was never detecting the peer. Detection alone cannot decide who yields — which is
exactly why the fix below does not try to detect the peer at all; it removes the shared tree
instead.

**The same baseline spent on refusing instead of on staging — rejected.** It has a better release
than a window (someone commits the paths, rather than a clock expiring against whoever stopped
working), but it is still a refusal, so it still needs manual coordination to clear, and it buys
nothing over scoping the stage: identical data, identical coverage, worse ergonomics.

**Worktree tooling as a documented practice only, with no enforcement — the prior draft's stance,
now narrowed rather than reversed.** Isolation still makes the failure unrepresentable rather than
detectable, and is still the better answer where it applies. What changes here is only the claim
that _nothing_ can enforce it. `/orchestrate` deliberately running every subagent in one tree is a
real case the claim-time check below does not touch (it operates inside a worktree `/orchestrate`
already entered, so the check passes and the collision `/orchestrate` accepts on purpose is
untouched) — but "a session claims directly on the main worktree," which is what actually happened
on 2026-08-30, is a narrower and checkable case, and narrowing "not this ticket" to "not the case
`/orchestrate` needs" is the whole of what changed.

**Full closure of the mid-ticket half — not reachable, and this ticket does not claim it.** Even
with the claim-time check, two sessions can still choose to run inside the _same_ already-created
worktree — nothing stops a second terminal or session from `cd`-ing into a directory a first
session already claimed a ticket in. No in-tree mechanism can prevent an operator from doing that;
it is a choice made outside every tool discussed here. What the claim-time check removes is the
specific shape the incident actually took — an implement session and a claimless drafting session
sharing the one checkout that was never supposed to host implementation work in the first place —
without reviving the symmetric-refusal or freshness-window shapes already ruled out above.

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
- The claim-time worktree check is a new, separate refusal in `seed-start.mjs`, alongside (not
  replacing) the existing `isResolvedStatus` refusal there. It fires before the ticket file is
  touched and before the session store is written, so a refused claim leaves nothing behind to
  clean up. `SEED_ALLOW_MAIN_WORKTREE` is read from `process.env` at that same point, before the
  worktree check runs — a truthy value (`=1`) short-circuits the refusal entirely, so the rest of
  `seed:start` proceeds exactly as if the check had passed.
- `nextIssueNumber` (`seed-tracker.mjs`) allocating by `readdirSync(issuesDir)` means two worktrees
  filing a ticket pick the same number (`d70d285` is evidence of the `INDEX.md` half of that —
  a union-merge fast-forward that left `INDEX.md` stale against two worktrees' concurrent closes,
  needing a manual regen). It is real, pre-existing, and independent of this ticket. It is feasibly
  fixable in principle — `nextIssueNumber` could scan every local branch's committed tree
  (`git for-each-ref` plus `git ls-tree -r <branch> -- <issuesDir>`, since branch objects are shared
  across worktrees via the common `.git` directory regardless of which worktree has a branch
  checked out) rather than only the current worktree's working directory — but that fix is capped
  at committed state: a ticket file another worktree has drafted but not yet committed is still
  invisible to it, the same structural limit as everything else in this ticket. Pushing more
  implement sessions into worktrees (this ticket's own change) does not, by itself, increase how
  often two worktrees file a ticket concurrently — that risk comes from concurrent `/to-tickets` or
  `/explore-spec` runs, which already happen on separate worktrees today regardless of this ticket.
  It wants its own ticket and must not ride along here, unchanged from the prior draft's stance.

### Decided: an environment-variable escape hatch, not a flag

The refusal ships with one opt-out: `SEED_ALLOW_MAIN_WORKTREE=1` bypasses it. Deliberately an
environment variable, not a `--force`-style CLI flag — a flag sits right next to the command being
run and is easy to habituate into every invocation without noticing, which would quietly reopen the
exact hole this ticket closes. An environment variable set for a project that genuinely doesn't use
the worktree-per-batch convention (or a one-off case that needs it) is a deliberate, visible,
repo- or shell-level choice rather than something that rides along silently on a retyped command.

The escape hatch exists for repos and situations unlike this one's own history, which is
worktree-per-batch on every implementation session but one — this repo is not expected to ever set
it. It must be documented next to the refusal itself, not left for someone to discover by reading
the source.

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
- [ ] `seed:start` refuses to bind a claim when run from the repository's main worktree (per
      `git worktree list --porcelain`'s first entry), naming both fixes — `EnterWorktree` inside
      Claude Code, `git worktree add <path> -b <branch>` anywhere else — and pointing at
      `docs/WORKFLOW.md`'s Phase 3 for why
- [ ] The main-worktree refusal has its own pure function, unit-tested against a fixture with a real
      linked worktree (not just the main one), asserting: claim refused from the main worktree,
      claim succeeds unchanged from a linked one, claim succeeds from the main worktree when
      `SEED_ALLOW_MAIN_WORKTREE=1` is set
- [ ] The main-worktree refusal never fires on `seed:close` — a ticket claimed before this ships, or
      any ticket closed from wherever it was claimed, is unaffected
- [ ] `SEED_ALLOW_MAIN_WORKTREE=1` bypasses the refusal; there is no equivalent CLI flag, and the
      refusal message itself names the environment variable rather than pointing at a flag
- [ ] `docs/agents/issue-tracker.md`'s staging paragraph no longer says staging "sweeps in
      everything dirty", and describes what close now stages and what it reports instead
- [ ] `docs/WORKFLOW.md` and `docs/agents/issue-tracker.md` describe the worktree convention as
      enforced at claim time, not only documented practice, and document
      `SEED_ALLOW_MAIN_WORKTREE=1` next to that description — what it does, and that it's meant for
      repos or situations that don't use worktree-per-batch, not as a routine override
- [ ] This ticket adds no new refusal on `seed:close` beyond what already exists, ships no
      `nextIssueNumber` fix, and leaves the existing cruft and foreign-claim guards unchanged;
      `foreign-claim-parity.test.mjs` passes untouched
- [ ] `npm run format`, `npm run lint`, and `npm run test:scripts` pass
