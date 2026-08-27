---
Title: The read path and bloat control
Status: needs-triage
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
