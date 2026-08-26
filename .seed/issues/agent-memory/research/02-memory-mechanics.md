# Agent-memory mechanics and prior art

Research for ticket `02-agent-memory-mechanics-and-prior-art`. Scope is
**mechanics** — how memory systems store, retrieve, and prune. What is _worth_
storing is ticket 03 and stays out of here.

Every claim below is cited to a primary source (official docs, the source repo,
or the paper).

---

## 1. Anthropic Claude "memory tool"

Primary source:
<https://platform.claude.com/docs/en/docs/agents-and-tools/tool-use/memory-tool>

**Storage format.** A directory of plain **files** under a `/memories` prefix —
no schema imposed, "a directory of memory files" the model can "create, read,
update, and delete." Format is whatever the model writes; the docs' examples use
`.xml` and `.txt` files. The tool is **client-side**: "Claude only requests
memory operations. Your application executes each request against storage you
control" — the `/memories` path maps onto real storage (a per-user directory,
DB keys) in the host app.

**Write path.** The model emits a `memory` tool call with a `command`. Six
commands: `view`, `create`, `str_replace`, `insert`, `delete`, `rename`.
`create` writes a whole file (`file_text`); `str_replace` and `insert` edit in
place; `delete`/`rename` manage the tree. Edits are line/substring operations on
existing files — **this store is mutable and rewritable, not append-only.**

**Retrieval.** Explicitly _just-in-time_, not load-everything: "Rather than
loading all relevant information up front, an agent records what it learns in
memory files and reads them back on demand." The API auto-injects a system
instruction: `IMPORTANT: ALWAYS VIEW YOUR MEMORY DIRECTORY BEFORE DOING ANYTHING
ELSE.` The fresh session's first move is `view /memories` — a **directory
listing** (sizes + paths, 2 levels deep) — then it `view`s only the files that
look relevant. So retrieval = **cheap index (the directory tree) + on-demand file
reads**, with file selection done by the model reading filenames. Long files are
paged: `view` truncates text past 16,000 characters, and the model reads the rest
with `view_range: [start, end]`.

**Bloat control.** Pushed onto the host app as "Security considerations":

- _File storage size_ — "Track memory file sizes and cap how large a file can
  grow. Consider capping how many characters the `view` command returns, and let
  Claude page through the rest with `view_range`."
- _Memory expiration_ — "Periodically delete memory files that haven't been
  accessed in a long time."
- The model is also prompted to self-curate: "You can rename or delete files that
  are no longer relevant. Do not create new files unless necessary."
- Two adjacent server-side mechanisms handle the _conversation_ (not the store):
  **context editing** clears old tool results from context, and **compaction**
  summarizes the whole conversation server-side near the context limit. Memory
  "preserves the information that must survive summarization."

**Multisession software-dev pattern** (same doc): an initializer session sets up
a **progress log** + **feature checklist** up front; each later session opens by
reading them and closes by updating the progress log. "Mark a feature complete
only after end-to-end verification." This is the closest official analog to a
learning-loop, and it is deliberately structured files, not ad-hoc notes.

---

## 2. Letta / MemGPT

Primary sources: MemGPT paper <https://arxiv.org/abs/2310.08560>; Letta docs
<https://docs.letta.com/guides/core-concepts/memory/memory-blocks>,
<https://docs.letta.com/guides/core-concepts/memory/archival-memory>,
<https://docs.letta.com/concepts/memory-management/>.

**Model.** OS-virtual-memory analogy: a small fast **main context** (in the LLM
window) backed by large slow **external context**, with the LLM paging data
between them via function calls ("virtual context management … inspiration from
hierarchical memory systems in traditional operating systems").

**Storage format / tiers.**

- **Core memory** = labeled in-context **memory blocks** (e.g. `human`,
  `persona`), string values with a **default ~2,000-character limit per block**
  (customizable). Always in context.
- **Recall memory** = conversation/message history (out of context, searchable).
- **Archival memory** = an external **vector database** of passages, "unlimited
  storage," semantically searchable, agent-**immutable** (agent can insert but not
  easily edit/delete; developers can via SDK).

**Write path.** The agent self-edits by calling tools: `core_memory_append` /
`core_memory_replace` (legacy) and the newer `memory_insert`, `memory_replace`,
`memory_rethink`, `memory_finish_edits` for blocks; `archival_memory_insert` for
archival passages.

**Retrieval.** Core memory needs no retrieval — it is always resident. Out-of-
context is pulled in on demand: `archival_memory_search` runs **embedding /
semantic search** over archival passages; recall memory is searched over
conversation history. The model decides when to search and pages results into
main context.

**Bloat control.** This is MemGPT's core contribution — **context-window overflow
management**: when main context fills, older messages are **evicted via a queue**
and **recursively summarized/flushed** into recall/external storage before being
dropped, keeping the working set small while nothing is lost. Archival growth is
handled by search (you never load it whole).

---

## 3. mem0

Primary sources: <https://docs.mem0.ai/core-concepts/memory-types>,
<https://docs.mem0.ai/core-concepts/memory-operations>; repo
<https://github.com/mem0ai/mem0>.

**Storage format.** A **vector store** of extracted "memories" (facts), plus a
history DB; an optional **graph** layer stores entities and relations. Every
memory is scoped by identifiers: `user_id`, `agent_id`, `run_id` (and `app_id` on
the platform).

**Write path — extract-then-reconcile, NOT raw append.** The `add` pipeline:

1. **Extraction** — "Mem0 sends the messages through an LLM that pulls out key
   facts, decisions, or preferences to remember."
2. **Candidate retrieval** — "embeds the new messages and runs a vector search
   against memories already in that same scope, to find candidates that might
   need to change."
3. **Consolidation** — "a single LLM call compares the new messages against the
   retrieved candidates and decides, **per fact, whether to `ADD`, `UPDATE`,
   `DELETE`, or leave a memory alone**."

So mem0's default write path is _reconciling_: a new fact can overwrite or delete
an old one. (An `infer=False` mode stores the payload verbatim and warns
"duplicates can land" — i.e. append-only mode is explicitly the un-deduplicated
one.)

**Retrieval.** Semantic **vector search** scoped by the identifiers, with ranking
by relevance; "both OSS and Platform extract named entities … and use shared
entities between memories to boost related results at search time." Never loads
the whole store — always a scoped top-k query.

**Bloat control.** Consolidation itself _is_ the bloat control: `UPDATE`/`DELETE`
keep contradictory or superseded facts from piling up, and extraction discards
non-salient chatter. Memories can carry an `expiration_date` and are hidden after
it unless `show_expired` is passed.

---

## 4. This repo's own surfaces

### `consolidate-memory` skill (local plugin skill)

Path: `skills-plugin/.../skills/consolidate-memory/SKILL.md`. This is the
**bloat-control / retrieval-index pass** for the harness memory pattern below.

- **Format assumed:** a memory **directory** of per-topic markdown files + an
  index file `MEMORY.md`.
- **Consolidation rules (manual, LLM-run):** separate durable (preferences,
  relationships, workflows — keep/sharpen) from dated (one-off tasks, passed
  deadlines — retire or fold the lasting takeaway up); **merge overlapping
  files**; convert relative time ("next week") to absolute dates; **"Drop what's
  easy to re-find"** — cut anything re-derivable from tools, keep what is hard to
  re-derive.
- **Index discipline (the retrieval surface):** `MEMORY.md` kept **under 200
  lines and ~25KB**, one line per entry under ~150 chars, shape
  `- [Title](file.md) — one-line hook`. The index is what a fresh session skims;
  topic files are read on demand — same just-in-time shape as Claude's memory
  tool.

### `import-memory` skill (local plugin skill)

Path: `skills-plugin/.../skills/import-memory/SKILL.md`. Mechanically relevant
bits (its taxonomy and additive rule; its privacy filter belongs to ticket 01/03,
not here):

- **Fixed taxonomy of files:** `/profile.md` (identity, one `- [stated] key:
value` line each), `/areas/<slug>.md` (one per active effort), `/people/
<slug>.md`, `/topics/<slug>.md` (one per domain). Kebab-case slugs, one entity
  per file.
- **Additive-only discipline:** "Create new memory files or append new lines to
  existing ones. Never rewrite, reorder, or delete any existing memory line" — on
  conflict, **add nothing and flag the conflict** rather than overwrite. This is
  the one prior-art example that is _append-only by rule_, and note how it handles
  contradiction: it refuses the write and escalates, it does not reconcile.
- **Line format:** every line a single fact, prefixed `[stated]`, "never copy the
  export's prose verbatim … Summarize and restructure into single-fact lines."
- **Batching:** ~10 writes/turn, continues across turns.

### Harness "auto-memory" pattern (per-fact markdown + `MEMORY.md` index)

Described in the environment's auto-memory system prompt and operated by the two
skills above. Shape: a memory directory, **one file per topic/entity**, plus a
skimmable **`MEMORY.md` index** that a fresh session reads first to decide which
files to open. Retrieval = index-then-read (no embeddings). Bloat control = the
periodic `consolidate-memory` reflective pass (merge, retire, re-index). This is
Anthropic's documented long-running-agent pattern in miniature (cf.
<https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents>
and the multisession pattern in the memory-tool doc).

---

## 5. Comparison table

| System                    | Storage                                                                       | Write path                                                                    | Retrieval (avoid loading all)                                                     | Bloat control                                                                                                       |
| ------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Claude memory tool        | Files under `/memories`, host-defined format                                  | 6 file commands (`view/create/str_replace/insert/delete/rename`), **mutable** | `view /memories` dir listing → read relevant files on demand; `view_range` paging | Host-enforced size caps + expiry-by-inactivity; model self-prunes; context-editing/compaction on the _conversation_ |
| Letta/MemGPT              | Core blocks (in-context, ~2KB each) + recall (history) + archival (vector DB) | Self-edit tools + `archival_memory_insert`                                    | Core always resident; `archival_memory_search` = embedding search, paged in       | Queue eviction + **recursive summarization** of overflow into external tiers                                        |
| mem0                      | Vector store (+graph, +history DB), scoped by user/agent/run                  | LLM **extract → search candidates → per-fact ADD/UPDATE/DELETE/NOOP**         | Scoped top-k vector search + entity-boost ranking                                 | Reconciliation (UPDATE/DELETE) + `expiration_date`                                                                  |
| consolidate-memory (repo) | Per-topic `.md` + `MEMORY.md` index                                           | Manual reflective rewrite                                                     | Skim index → read topic file                                                      | Merge/retire/re-index pass; index ≤200 lines/25KB                                                                   |
| import-memory (repo)      | Taxonomy of `.md` files, one-fact lines                                       | **Append-only**, additive, conflict → flag not overwrite                      | Fixed slug taxonomy = addressable by path                                         | (deferred to consolidate pass)                                                                                      |

---

## 6. Recommended shape for an append-only committed JSONL learning-loop

Constraints from the effort: **append-only** (git `union` merge, entries
independent), **committed under `.seed/`**, **JSONL**. Reading these against the
prior art:

### What fits

- **Just-in-time retrieval via a cheap index, not the whole store** (Claude
  memory tool; harness `MEMORY.md`). This is the strongest transferable pattern
  and the natural fit for JSONL: a fresh agent must never read the whole log into
  context. Append events to `log.jsonl`; maintain a small **derived digest/index**
  that the agent reads first, then it pulls only the matching raw lines. The
  digest is _derived_, so it can be regenerated and need not itself be
  append-only.
- **Index-then-read over embeddings.** mem0/Letta lean on a vector DB; that
  conflicts with "committed, plain files, no runtime service." For a git-committed
  JSONL log, prefer **structured fields + grep/filter** (by tags, area, ticket,
  type) the way the harness taxonomy makes files addressable by path — cheap,
  reviewable in a diff, no embedding infra. Embeddings are a possible _later_
  read-path optimization, not the baseline (this feeds ticket 07).
- **Consolidation as a separate scheduled pass** (`consolidate-memory`,
  MemGPT summarization, mem0 reconcile). Append-only forbids editing history, but
  nothing forbids a periodic pass that **reads the log and emits a compacted
  derived artifact** (a digest, or promotion into ADR/`CONTEXT.md` per the map's
  "distilling" note). Keep the raw log immutable; compact the _view_ of it.
- **Salience filtering at write time** (mem0 extraction; consolidate's "drop
  what's easy to re-find"). Even append-only should only append learnings worth
  inheriting — but _which_ learnings is ticket 03.
- **`expiration_date` / relevance decay** (mem0). Compatible: store a written-at
  timestamp (and optionally an expiry or a resolving ticket) per line; the read
  path and digest can **decay or hide** stale entries **without deleting** them —
  filtering, not mutation, which is exactly what append-only needs.

### What conflicts with append-only + committed + JSONL

- **In-place UPDATE/DELETE reconciliation** (mem0's default; Claude
  `str_replace`; Letta `core_memory_replace`). You cannot rewrite a prior line.
  The append-only substitute is a **tombstone / supersede event**: append a new
  line that references and invalidates an earlier entry's id, and let the read
  path/digest apply it. (Note `import-memory` already chose the even stricter
  variant — on conflict _flag, don't reconcile_.) This means **every entry needs a
  stable id** so later entries can point at it.
- **Vector DB / embedding stores** (mem0, Letta archival) — conflict with the
  no-runtime-service, everything-in-git constraint. Substitute: structured
  tags/fields + grep.
- **Mutable, model-curated file tree** (Claude memory tool's rename/delete
  self-tidying; consolidate's merge-and-retire that _edits files in place_) —
  conflicts with an immutable log. The tidying has to move into the **derived
  digest layer**, never the log itself.
- **Unbounded in-context core blocks** (Letta) — irrelevant here; a committed log
  is never "always in context," it is always retrieved on demand.

### Net recommendation (mechanics only)

An append-only `.jsonl` log where **each line carries a stable id, a timestamp,
and structured tags**; a **derived, regenerable digest/index** is the retrieval
front door (index-then-read, grep/filter over tags — not embeddings, not
whole-log loads); **corrections are new "supersede" lines** keyed to prior ids,
never edits; and **bloat is controlled by a periodic consolidation pass** that
compacts the _derived view_ (and can promote durable findings up to ADR/CONTEXT
per the map) while the raw log stays immutable. Timestamp + optional expiry give
relevance decay by filtering. The concrete schema, tag vocabulary, and the exact
read-path/digest design are tickets 05 and 07; this ticket only establishes that
these mechanics are the ones the prior art supports.
