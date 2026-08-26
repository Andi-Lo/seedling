---
Title: Agent-memory mechanics and prior-art
Status: resolved
Blocked by: none
---

Type: research

## Question

How do append-only (and adjacent) agent-memory systems actually work, and what
can we borrow for a JSONL learning-loop?

Survey the prior art with citations: Claude's native memory tool, Letta/MemGPT,
mem0, and this repo's own `consolidate-memory` / `import-memory` skills plus the
harness memory pattern (per-fact markdown files + a `MEMORY.md` index). For each,
capture:

- **Storage format** and why.
- **Write path** — how entries get created.
- **Retrieval** — how a fresh session loads only what's relevant without dragging
  the whole store into context (indexing, filtering, digests, embeddings).
- **Bloat control** — rotation, size caps, relevance decay, summarization /
  consolidation.

Deliverable: a cited comparison and a recommended shape for an **append-only
JSONL** learning-loop — retrieval strategy and bloat controls — calling out which
prior-art patterns fit vs. conflict with append-only + committed + JSONL.

Boundary with #03: this ticket is the **mechanics** (how memory systems
store/retrieve/prune); #03 is the **content** (what is worth storing). Findings
here feed the read-path decision (#07).

## Answer

Surveyed five systems on store / retrieve / prune, all cited to primary sources —
full write-up in
[research/02-memory-mechanics.md](../research/02-memory-mechanics.md).

The transferable spine across prior art is **just-in-time retrieval via a cheap
index, never load-the-whole-store**: Claude's memory tool `view`s a directory
listing then reads files on demand; the repo's harness pattern skims a
`MEMORY.md` index (kept ≤200 lines/25KB by the `consolidate-memory` pass) then
reads topic files. Letta/MemGPT and mem0 instead lean on **embedding/vector
search** plus reconciliation — mem0's write path is LLM extract → vector-search
candidates → per-fact `ADD/UPDATE/DELETE/NOOP`; MemGPT pages overflow out via
queue eviction + recursive summarization.

**Recommended shape for the append-only committed JSONL log:** each line carries a
stable **id + timestamp + structured tags**; a **derived, regenerable digest** is
the read front door (index-then-read, grep/filter over tags — not embeddings, no
runtime service, given "committed plain files"); **corrections are new
`supersede` lines** keyed to a prior id, never in-place edits; **bloat is
controlled by a periodic consolidation pass** that compacts the _derived view_
(and can promote durable findings into ADR/`CONTEXT.md`) while the raw log stays
immutable; timestamp + optional expiry give **relevance decay by filtering**.

Conflicts to note: in-place `UPDATE/DELETE`, mutable model-curated file trees, and
vector DBs all clash with append-only + committed + JSONL — replaced by
tombstone/supersede lines, a derived digest layer, and tag-grep respectively.
Schema (05) and the exact read-path/digest (07) build on this.
