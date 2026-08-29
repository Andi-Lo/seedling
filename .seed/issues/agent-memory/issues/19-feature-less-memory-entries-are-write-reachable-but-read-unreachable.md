---
Title: Feature-less memory entries are write-reachable but read-unreachable
Status: needs-triage
Blocked by: none
---

## What to build

The write path and the read path disagree about whether `feature` is optional, and a lesson can
fall through the gap.

- **Write**: `feature` is optional on lesson records. `seed-memory-validate.mjs` type-checks it
  only when present (`record.feature !== undefined && typeof record.feature !== 'string'`), so
  `seed:remember` accepts an entry with no `feature` at all — guardrail passes, schema passes,
  the `Stop` gate passes, the line lands in the log.
- **Read**: `buildDigest` filters on `record.feature !== feature` (exact match), so an entry with
  no `feature` is excluded from **every** feature's digest. `seed:start` is the only automatic
  read surface and there is no query skill, so that entry can never surface anywhere.

Result: a lesson someone judged worth keeping is written, validated, committed, merged — and
silently unreachable forever. Both halves are individually documented as intentional
(`docs/agents/memory.md`, "Schema" and "Reading: the `seed:start` digest"), but nothing enforces
the invariant the read path assumes, so the failure is silent rather than refused.

Two candidate resolutions — this ticket picks one, hence `needs-triage`:

1. **Tighten the write path.** Make `feature` required for lesson types (control records keep
   `supersedes` instead). `seed:remember` refuses an entry without one; `/remember` fills it from
   the claimed ticket's feature. Simple and closes the gap at the source, but it forecloses
   repo-global lessons entirely — the Windows-CRLF-trap class of lesson then has to be
   duplicated under every feature slug or pushed to `CONTEXT.md`.
2. **Widen the read path.** Treat a feature-less lesson as repo-global and surface it in every
   digest, marked as such. Keeps a genuinely cross-cutting lesson expressible, but every digest
   grows monotonically with the global set, which is the bloat pressure
   `.seed/issues/agent-memory/research/07-read-path-and-bloat.md` was wary of — and the digest's
   condense hint is the only backstop shipped today.

Deciding between them is a judgment about what memory is *for*: per-feature recall only, or a
repo-wide lesson store with a per-feature view. Worth settling explicitly rather than inheriting
from whichever code path is easier to change.

Related: the digest is only reachable through `seed:start`, so `/fix` post-close, ad-hoc work,
and the grill → `/to-spec` → `/to-tickets` front half never see prior lessons at all, and the
first ticket of any new feature has a structurally empty digest. That's a separate design
question about read surfaces, not this ticket — noted here so whoever triages this one knows it
sits next door.

## Acceptance criteria

- [ ] TODO — filled in once resolution 1 or 2 is chosen and the ticket is re-triaged.
- [ ] Whichever way it lands: write path and read path agree, and an entry the write path accepts
      is reachable from some read surface.
- [ ] `docs/agents/memory.md` updated so "Schema" and "Reading" describe one rule, not two.
