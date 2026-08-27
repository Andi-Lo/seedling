---
Title: Quality gate ignores work it does not own
Status: done
Blocked by: none
---

## What to build

`docs/WORKFLOW.md`'s implement loop assumes one editor per worktree: a human
claims a ticket, builds it, closes it. `/orchestrate` breaks that assumption.
It runs every subagent inside the orchestrating session's own worktree — one
subagent in flight at a time, backgrounded, with the parent free to edit
concurrently (`.claude/skills/orchestrate/SKILL.md`) — so the parent
session's `Stop` gate — `.claude/hooks/run-quality-gate.mjs`, which runs
lint, issue-frontmatter validation, the skills-contract check, and
`test:scripts` over the whole tree — sees the subagent's half-finished work
and blocks the parent's turn on it.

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

The session id to compare against is already resolvable — `resolveSessionId`
in `.seed/scripts/lib/seed-session.mjs` reads it from the `Stop` hook's stdin
payload (`payload.session_id`) the same way `seed-session-hook.mjs` already
does. `run-quality-gate.mjs` currently reads none of this; wiring it in is
new work, but the pattern is proven, not invented here.

Out of scope, but worth naming: "no `closedAt`" is a proxy for "live," not a
real liveness signal. A claim left behind by a crashed or abandoned session
(one that never ran `seed:close`) looks identical to a genuine in-progress
foreign claim, and stays that way for up to `PRUNE_AFTER_DAYS` (currently 14
days) — during which every failing gate run on any ticket, in any session,
downgrades to a non-blocking warning. Detecting staleness is a separate
ticket if it turns out to matter in practice; this one should not silently
paper over the gap.

Widen this effort's `spec.md` scope while here: it names three gaps
(environment, Skills, rituals) and this ticket's siblings are a fourth —
concurrent-editing correctness bugs surfaced by `/orchestrate` — that the
current framing doesn't mention. One sentence, not a rewrite.

## Acceptance criteria

- [x] The gate detects a live foreign claim (an entry in `.seed/.sessions.json` with a ticket, no `closedAt`, and a different session id) and reports a failure as a warning naming that ticket instead of blocking the turn
- [x] With no live foreign claim, a failing gate blocks with the same output it produces today — asserted, so the single-editor path can't regress
- [x] The detection is a pure function over session-store contents, unit-tested in `.claude/hooks/lib/` alongside the existing hook tests, covering: no store file, an empty store, an own-session claim, a closed foreign claim, and a live foreign claim
- [x] `.seed/issues/harness-hardening/spec.md`'s "What to build" gains one sentence naming concurrent-editing correctness (this ticket and its siblings) as a fourth gap alongside environment, Skills, and rituals
