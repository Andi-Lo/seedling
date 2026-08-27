---
Title: The read path and bloat control
Status: resolved
Blocked by: 02, 05
---

Type: grilling

## Question

How does a fresh session surface the **relevant** learnings without dragging the
whole log into context, and how does the log stay small over time?

### Settled framing (do not re-litigate — established in charting discussion)

The architecture is **event sourcing** (see the map's Notes):

- The raw `log.jsonl` is an **immutable event stream** — the source of truth,
  never edited.
- The read surface is a **derived digest / projection** — disposable and
  regenerable from the log, so it does _not_ obey append-only.
- **Immutability applies to the raw log, not to what the agent reads.** So
  "condense the memory" never means editing log lines; it means regenerating the
  projection and (optionally) checkpointing the log.

**Condensation has three levels**, and this ticket decides how far to go:

1. **Rebuild the digest** (cheapest, purely derived, safe to automate): re-read
   the log, apply `supersede`/tombstone lines so a corrected lesson shows only its
   latest form, collapse exact duplicates. Log untouched. (There is no per-entry
   `expiry` field — #05 rejected it; obsolescence is handled by `tombstone` and
   read-time recency ranking on `ts`, not a written-in expiry date.)
2. **Checkpoint + rotate** the raw log so the live file doesn't grow forever:
   freeze the current log into an archive segment (e.g. `log/2026-W34.jsonl`),
   write a condensed baseline, start a fresh `log.jsonl`. History is archived and
   replayable, not lost — the git-gc / LSM-compaction / WAL-checkpoint model
   (immutable in normal operation; deliberate wholesale compaction as a
   maintenance act). Storage layout for this is #04.
3. **Promote to durable surfaces** — a recurring lesson graduates into an ADR or
   `CONTEXT.md`, then expires from the log (the map's "distilling" fog item).

**Mechanical vs. LLM.** Applying tombstones, dropping exact dups, expiring by date
are _deterministic_ and safe to automate unsupervised. Semantic dedup ("these are
the same lesson") and promotion-to-ADR need _judgment_ and must be reviewable (a
PR, or a human-in-the-loop pass like this repo's manual `consolidate-memory`
skill). Because level 2 keeps the raw archive forever, even a bad LLM pass is
recoverable by replay.

**Operationalization.** The leading proposal is a **scheduled condense job**
(e.g. weekly). Open sub-question this ticket must answer: who runs and _commits_
it — a CI job, or a `seed:memory-consolidate` command someone runs — noting a
`local`/gitignored project (state model, #09) has no commit to make.

### Still to decide

- **Retrieval** — is memory loaded at `seed:start`? Filtered by the current
  feature/ticket? Queried on demand? What does the agent actually see, and when.
- **Bloat control** — which of the three condensation levels ship, size caps,
  relevance-decay policy, and how much is automatic vs. manual/reviewed.

Blocked until #05 fixes the schema the retrieval keys off. Ties into #08's
pipeline hooks and #04's storage layout (rotation/archive segments).

## Answer

Resolved against prior art already surveyed for #02 (research:
`research/07-read-path-and-bloat.md`, which adds the retrieval-fit argument and
checks this repo's actual infrastructure — it doesn't re-survey the field).

### Retrieval

A **digest at `seed:start`, filtered by `feature`, computed on read.** The
closest prior-art match is Claude's memory-tool pattern — a cheap index read
first, only relevant material opened — sharper here because #05's schema
already carries the filter key (`feature`) `seed:start` already has in hand
(`parts.feature`), so "what's relevant" is a lookup, not a model guessing from
filenames. No standing query tool for v1 (see #08's answer, which already
declined a fifth "query" skill-surface): the automatic digest is the entire
read surface until real log content proves it insufficient.

Digest shape: one line per live lesson (post-`supersede`/`tombstone`,
deduplicated by `id`), grouped by `type`, newest-first by `ts`. When the digest
crosses roughly the same order of magnitude `consolidate-memory`'s `MEMORY.md`
caps at elsewhere in this repo (~200 lines / ~25KB, per
`research/02-memory-mechanics.md` §4) — a convention borrowed as a sane
anchor, not a binding requirement from a different memory surface — the digest
itself prints a one-line hint to run `seed:memory-consolidate`, rather than
silently truncating.

### Bloat control — level 1 only ships with this ticket

**Level 1 (rebuild digest)** is what's specified above: purely derived,
recomputed on every read, log untouched, needs no trigger or schedule.

**Levels 2 (checkpoint + rotate) and 3 (promote to durable surfaces) are
deliberately out of scope for this ticket**, deferred rather than designed
now — consistent with the map's own "Not yet specified" note on promotion, and
newly confirmed for rotation too: this repo has no CI
(`docs/agents/quality-gate-hooks.md:3` — confirmed, `.github/workflows` doesn't
exist), so a _scheduled_ condense job isn't a mechanism this codebase can run
today, only a manually-invoked one. Building rotation now would be designing
against storage volume the log doesn't have yet (nothing rotates on day one).
When the log has grown enough to need it, `seed:memory-consolidate` is the
right name for that future manual pass (matching #06's `seed:<verb>` naming),
running against `.seed/memory/*.jsonl` per #04's glob-scoped layout — but its
design is a follow-up ticket, not this one.

### Downstream consequences

- **#04** — layout already anticipates rotation (glob-scoped `union`
  attribute) without this ticket having to design it yet.
- **#08** — the `seed-start.mjs` digest call this ticket's retrieval design
  slots into is already wired per #08's answer; this ticket fixes what that
  call returns.
- **A follow-up ticket** (not yet filed) will own levels 2/3 — checkpoint
  format, rotation trigger, and the promotion-to-ADR/`CONTEXT.md` review flow —
  once the log has enough real content to make that design concrete rather than
  speculative.
