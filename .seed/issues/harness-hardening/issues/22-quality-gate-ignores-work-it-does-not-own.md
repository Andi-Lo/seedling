---
Title: Quality gate ignores work it does not own
Status: ready-for-agent
Blocked by: none
---

## What to build

`docs/WORKFLOW.md`'s implement loop assumes one editor per worktree: a human
claims a ticket, builds it, closes it. `/orchestrate` breaks that assumption.
It runs a subagent inside the orchestrating session's own worktree, so the
parent session's `Stop` gate — `.claude/hooks/run-quality-gate.mjs`, which
runs lint, typecheck and tests over the whole tree — sees the subagent's
half-finished work and blocks the parent's turn on it.

Observed on the `ride-day-waypoints` batch: a subagent retyped
`resupplyPreference` from an enum to an array, which is the first step of the
change its ticket asked for. Every call site broke at once, as expected. The
orchestrating session's gate then failed on those errors roughly ten times in
a row, once per turn, each time feeding back a screenful of a migration the
parent had not made and could not safely finish — editing those files would
have collided with the agent actively rewriting them. The gate was reporting
a true fact about the tree and a useless one about the session.

The gate should distinguish "this session broke the tree" from "someone else
is mid-edit in it". `.seed/.sessions.json` already records enough to tell:
each entry carries a ticket path, `claimedAt`, and `closedAt` once closed, so
a claim with no `closedAt` belonging to a different session is a live foreign
claim.

When one exists, a failing gate should report once, briefly, naming the
ticket that holds the tree — and not block. When none exists, behaviour must
not change at all: a session that breaks its own tree still gets stopped,
with the full output, exactly as today. Do not weaken the single-editor case
to fix the concurrent one.

Widen this effort's `spec.md` scope while here. It currently frames the
harness work as token-usage optimization, which no longer covers what lives
here — this ticket and its siblings are correctness bugs in the same surface.
One sentence, not a rewrite.

## Acceptance criteria

- [ ] The gate detects a live foreign claim (an entry in `.seed/.sessions.json` with a ticket, no `closedAt`, and a different session id) and reports a failure as a warning naming that ticket instead of blocking the turn
- [ ] With no live foreign claim, a failing gate blocks with the same output it produces today — asserted, so the single-editor path can't regress
- [ ] The detection is a pure function over session-store contents, unit-tested in `.claude/hooks/lib/` alongside the existing hook tests, covering: no store file, an empty store, an own-session claim, a closed foreign claim, and a live foreign claim
- [ ] `.seed/issues/harness/spec.md`'s scope covers harness correctness, not only token usage
