# The read path and bloat control — findings

Research feeding ticket `07-the-read-path-and-bloat-control.md`. The mechanics
comparison across prior art already lives in
`research/02-memory-mechanics.md` §5-6 (Claude memory tool, Letta/MemGPT, mem0,
this repo's own `consolidate-memory`/`import-memory`) and isn't repeated here —
this file adds what's specific to ticket 07's two open questions: **retrieval**
(what does `seed:start` actually show) and **operationalizing condensation**
(who runs it, and on what trigger), checked against what this repo can
actually run.

## 1. Retrieval — the closest prior-art match is already identified

Re-reading `research/02-memory-mechanics.md` §1 and §4 with ticket 07's specific
question ("is memory loaded at `seed:start`? filtered by feature? queried on
demand?"): the Claude memory-tool doc's pattern is the tightest fit precisely
_because_ #08 already anchored the read path to `seed:start` (a fixed,
single-shot moment, not a standing tool loop) —

> "Rather than loading all relevant information up front, an agent records
> what it learns in memory files and reads them back on demand" — but the
> _first_ move of a fresh session is a directory **listing** (cheap index), not
> the full store, and only files that "look relevant" get opened.

Mapped onto a single JSONL log rather than a file tree: the "directory listing"
equivalent is a **digest** — a short, pre-filtered rollup — and "looks
relevant" is answered structurally rather than by the model guessing from
filenames, because #05's schema already carries the filter key: `feature`.
`seed:start` already knows `parts.feature` for the ticket it just claimed (see
`.seed/scripts/seed-start.mjs`), so filtering is a lookup, not a judgment call —
this repo's version of the memory-tool's directory listing can be more precise
than "skim filenames," because the schema gives an exact key.

This confirms (does not newly discover) that "digest filtered by current
feature, shown automatically at `seed:start`" — the shape #06 and #08 already
assumed — matches the one piece of prior art built for the same problem
(session boundary, avoid loading everything, filter to what's relevant now).

## 2. Bloat control's three levels — checked against what this repo can run

The ticket's own "Settled framing" already fixes three condensation levels
(rebuild digest / checkpoint+rotate / promote to durable surfaces) and flags one
open sub-question: **who runs and commits the scheduled condense job** — a CI
job, or a manually-invoked script.

Primary-source check of this repo's actual infrastructure:

```
$ ls .github/workflows
(no such directory)
```

confirmed against `docs/agents/quality-gate-hooks.md:3`: "rather than a git
pre-commit hook or CI (neither exists yet for this repo)". **There is no CI to
schedule a job in.** This isn't a preference — a "scheduled CI job" isn't an
available mechanism in this codebase today, the same fact that already shaped
ticket 08's answer (no CI leg for the secret/schema validator either).

This settles the sub-question by elimination for the levels that need
_triggering_ at all:

- **Level 1 (rebuild digest)** needs no schedule — it's cheap and derived, so
  the natural trigger is "whenever `seed:start` reads it" (recompute on read,
  per #07's own framing that this level is "safe to automate" and purely
  derived). No job, no commit, nothing to schedule.
- **Level 2 (checkpoint + rotate)** and **level 3 (promote to durable
  surfaces)** both need a **commit** (a rotated archive segment, or an edited
  `CONTEXT.md`/new ADR) and both need **judgment or at least a size trigger** —
  neither can be "just recompute on read." With no CI available, the only
  mechanism this repo can actually run today is a **manually-invoked script**
  (`seed:memory-consolidate`, matching the `seed:<verb>` naming #06 already
  proposed) that a person or agent runs on demand or when the digest looks
  large — the same shape `consolidate-memory` already takes in this repo's
  plugin ecosystem (a manual, LLM-run reflective pass, not a cron job) per
  `research/02-memory-mechanics.md` §4.
- A **CI-scheduled** version of level 2/3 is a real future upgrade (weekly
  condense job, as the ticket's "leading proposal" suggests) but is blocked on
  this repo getting CI at all — worth naming as a documented follow-up rather
  than a decision this ticket can make today, mirroring how ticket 08 handled
  the same gap for the validator.

## 3. What's still a genuine decision (not resolved by primary sources)

- **Exact digest format** — one line per lesson? Grouped by type? Capped at a
  line/byte count the way `consolidate-memory`'s `MEMORY.md` caps at "200 lines
  and ~25KB" (`research/02-memory-mechanics.md` §4)? That numeric cap is a
  convention from a _different_ memory surface in this repo (personal
  cross-project memory, not this feature) — a reasonable anchor, not a
  transferable requirement.
- **Which condensation levels ship in v1.** Level 1 is cheap enough to always
  run; levels 2 and 3 cost design work (#04's rotation layout, and the
  promotion/review flow into ADR/`CONTEXT.md`) that could reasonably slip to a
  later ticket rather than block this one.
- **Size cap / relevance-decay policy** — no primary source fixes a number;
  this is a product judgment call.

See the chat proposal for a recommended default on each.
