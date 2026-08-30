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

### Approaches weighed

- **A — heartbeat the session store, and make "live" a freshness window** (recommended). Stamp
  `updatedAt` from `seed-session-hook.mjs` on every `Stop` for every session, claim or no claim,
  then define liveness as "another session id stamped within the window" instead of "has a ticket
  and no `closedAt`", leaving `planCloseGuard`'s dirty-path half untouched. Catches the exact shape
  that got through, and closes the stale-abandoned-claim gap ticket 22 named as out of scope, at
  the cost of trading a fact (`closedAt` is set or it isn't) for a wall-clock heuristic — and of
  refusing closes under `/orchestrate`, where ticket 22 records the orchestrating parent editing
  the tree while a subagent works.
- **B — isolation: make worktree-per-session cheap enough to be the default.** Ship the creation
  half of what `scripts/reap.mjs` already tears down, and remove its one real cost:
  `nextIssueNumber` (`seed-tracker.mjs`) allocates by `readdirSync(issuesDir)`, so two worktrees
  filing a ticket pick the same number — allocate instead from a counter under
  `git rev-parse --git-common-dir`, the one directory every worktree of a repo shares. Makes the
  failure unrepresentable rather than detectable — separate working trees cannot sweep each other
  — at the cost that nothing enforces it: `/orchestrate` deliberately runs every subagent in one
  worktree, so `seed:start` cannot simply refuse a second session in a tree.
- **C — claim-time dirt baseline.** Record `dirtyPaths(root)` into the session record at
  `seed:start` and refuse at close, naming any path that was already dirty when the ticket was
  claimed, foreign claim or not — the always-on shape ticket 26's cruft guard already uses. No
  liveness heuristic at all and no false refusal on files the ticket itself creates, at the cost of
  catching only dirt that predates the claim; a peer that starts writing after it is swept exactly
  as today, which is half of the observed incident.

A is recommended because it repairs the primitive the existing guard already depends on rather than
bolting a second detector beside it, and because it is the only one of the three that protects the
tree the harness cannot isolate — `/orchestrate`'s. It does not replace B: outside Claude Code
there are no hooks and so no heartbeat, and B is what holds there.

### Shape

- `markNudged` replaces the whole record (`{ nudgedAt, updatedAt }`). That is safe today only
  because it runs when no record exists. A per-turn stamp must merge into the existing record, or a
  claimed session loses `ticket` and `claimedAt` and the guard goes blind on the case it already
  covers.
- `foreignClaimRefusal` names a foreign _ticket_; a claimless peer has none. The message needs a
  variant that names the peer session id and when it was last active, so the human reading it can
  tell which window to go look at.
- Per-turn writes make the read-modify-write race on the store real rather than theoretical.
  `seed-close.mjs` already re-reads the store immediately before its final write for this reason;
  the `Stop` hook should read and write in the same breath rather than reuse a copy held across
  other work.
- `pruneSessions` (14 days, called only from `seed-start`) is unaffected: stamping keeps live
  entries fresh and never revives a pruned one.
- The detector exists twice on purpose — `.claude/hooks/lib/foreign-claim.mjs` for the `Stop` gate
  and `seed-session.mjs` for the ritual — because the two bundles ship independently, and
  `scripts/lib/foreign-claim-parity.test.mjs` pins them to identical behaviour on a fixed case
  list. One of that list's cases is `nudge-only entry from another session`, asserting today that
  a claimless peer is _not_ live. Widening only the close-side copy fails that test, so the change
  is either a new function beside `findLiveForeignClaim` in both bundles, or a widening of both
  copies plus that case — see Open Question 3.

## Acceptance criteria

- [ ] A session that never claimed a ticket is visible to `seed:close` as live — the `Stop` hook
      stamps `updatedAt` for every session on every turn, not once per session
- [ ] Stamping merges into the existing record: a claimed session still carries `ticket` and
      `claimedAt` after a stamp, asserted by test
- [ ] `seed:close` refuses when another session stamped inside the freshness window and the tree
      holds dirty paths outside this ticket's own bookkeeping (ticket file, `INDEX.md`, session
      store, note file), whether or not that session holds a claim
- [ ] The refusal names the peer session and its last-active time, not only the dirty paths
- [ ] With no other session active inside the window, close behaves exactly as today — same commit
      contents, same message, same trailer, no new prompt or flag — asserted so the single-editor
      path cannot regress
- [ ] The `--note-file` two-commit path holds the same guarantee, checked before either `stageAll`
- [ ] Liveness is a pure function over store contents plus an injected clock, unit-tested in
      `.seed/scripts/lib/seed-ritual.test.mjs` beside the existing `planCloseGuard` cases, covering:
      no store file, a claimless peer inside the window, a claimless peer outside it, the closing
      session's own record, and a claimed peer whose stamp has gone stale
- [ ] `scripts/lib/foreign-claim-parity.test.mjs` still passes, and its case list covers the
      claimless peer explicitly rather than by omission — whichever way Open Question 3 resolves,
      the `Stop` gate's downgrade behaviour is pinned by a test rather than left to drift
- [ ] `docs/agents/issue-tracker.md`'s staging paragraph describes what close now refuses on, in
      place of "another session's ticket with no `closedAt`"; `docs/agents/quality-gate-hooks.md`
      is updated only if Open Question 3 widens the `Stop` gate as well
- [ ] `npm run format`, `npm run lint`, and `npm run test:scripts` pass

## Open Questions

- **Spend this ticket on A (heartbeat) or B (isolation)?** — recommended default: A, because it
  holds without anyone remembering a practice, while B stays the documented practice that ticket
  04's acceptance criteria already write into `docs/WORKFLOW.md`. Only you can weigh whether the
  concurrent-in-one-tree pattern is worth tooling against or worth stopping.
- **How long is the freshness window?** — recommended default: 30 minutes, long enough to cover a
  slow build between turns and short enough that a pane left open overnight stops refusing closes.
  Nothing in the code implies a value; `PRUNE_AFTER_DAYS = 14` is the only existing time constant
  and is a different question.
- **Does the `Stop` gate get the widened liveness too, or only `seed:close`?** — recommended
  default: only `seed:close`, via a new function carried in both bundles beside
  `findLiveForeignClaim`, which stays as it is. Widening the shared detector would downgrade a
  failing lint or test run to a warning whenever any second session exists, which is a real loss of
  enforcement bought for a case ticket 22 did not build the gate for.
- **What happens to `/orchestrate` under A?** — recommended default: accept the refusal and amend
  `.claude/skills/orchestrate/SKILL.md`. Its loop keeps the orchestrating session awake while a
  subagent works (§2, `run_in_background: true`), and ticket 22 records that parent editing the
  tree concurrently in practice; those edits really would land in the subagent's close commit, so
  being refused is correct. The alternative — exempting subagent sessions from the check — reopens
  the exact hole this ticket closes.
