---
Title: Log taxonomy and JSONL entry schema
Status: resolved
Blocked by: 02, 03
---

Type: grilling

## Question

What are the entry **types** in the log, and what fields does each JSONL record
carry?

Consuming #03 (what a learning-loop should capture) and #02 (formats/mechanics),
decide:

- **Taxonomy** — a bounded, small set of entry types (e.g. mistake/correction,
  abandoned-approach, repo-gotcha, non-obvious-fact). Few enough to choose
  reliably at write time.
- **JSONL schema** — required fields (`id`, `timestamp`, `type`, `content`) and
  optional ones (session/agent id, ticket ref or `Ticket:` trailer, tags,
  related links). Minimal enough to write reliably, rich enough to retrieve on.
- **Validation** — is the schema enforced (a `.seed/scripts` validator on the
  `seed-validate-issues` model), and how does that coexist with append-only +
  `union` merge (a validator must tolerate unioned/interleaved lines)?

This is the spine the write-path (#06) and read-path (#07) hang off. Blocked
until #02 and #03 land.

## Answer

Resolved by grilling. The log is a JSONL stream of two kinds of line: **lesson
records** (the memory itself) and **control records** (append-only edits to prior
lessons). One flat schema covers both.

### Taxonomy — a closed 6-value `type` enum

Collapsed #03's five candidate categories to **four lesson types** (few enough to
choose reliably at write time), plus **two control types** that operate on prior
lessons rather than being lessons themselves:

**Lesson types:**

- `mistake` — a trap and its correction ("did X, failed because Y, do Z instead").
- `dead-end` — an abandoned approach and why, so the next agent doesn't re-walk it.
- `gotcha` — a non-obvious, costly, undocumented repo fact or constraint.
- `recipe` — a confirmed, verified working solution or good practice (merges #03's
  "confirmed-working-recipe" and "cross-task-good-practice" — both are "a positive
  pattern that works").

**Control types** (append-only edits, keyed to a prior `id`):

- `supersede` — replaces an earlier lesson with a corrected one; carries `content`.
- `tombstone` — retracts an earlier lesson as wrong/obsolete; carries no `content`,
  optionally a `reason`.

`type` is a **closed enum** — that's what makes it validator-checkable and a
reliable retrieval filter.

### JSONL schema — one record per line

**Required (every record):**

| field     | type   | notes                                                                                                                                             |
| --------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`      | string | `crypto.randomUUID()` — collision-free with no cross-branch coordination (the `union`-merge requirement, #04); dedup and `supersedes` key off it. |
| `ts`      | string | ISO-8601 UTC. The digest (#07) sorts and recency-ranks on this.                                                                                   |
| `type`    | string | One of the 6 enum values above.                                                                                                                   |
| `content` | string | The lesson, one free-text field. Required for lesson types and `supersede`; **absent** for `tombstone`.                                           |

**Optional (lesson records):**

- `feature` — the `.seed` **Feature**-slug the lesson came from (existing domain
  term; primary retrieval key by current work).
- `tags` — free-form array of strings, lowercase-kebab by convention (the grep/
  filter keys #02's retrieval leans on). Convention is **not** validator-enforced;
  #07 may revisit if free-form tagging proves too noisy to filter on.
- `session` — provenance (which agent session wrote it).

**Control records** additionally carry:

- `supersedes` — the `id` of the target lesson. `tombstone` may also carry `reason`.

**`content` is a single free-text string, not structured trap/fix halves.** A
structured split fights the types that have only one half (`gotcha`, `recipe`); the
"both halves" discipline (trigger → lesson → correction) lives in the write-skill's
phrasing guidance (#06), not the schema. Keeps it minimal enough to write reliably.

**No `expiry` field** (considered and rejected). At write time nobody can honestly
set when a lesson stops being true — a guessed date silently hides a still-valid
lesson, and #03 established _verified beats guessed_. Obsolescence has an
event-sourced answer already: a later agent who _observes_ a lesson is wrong appends
a `tombstone`. Time-decay is read-time ranking on `ts` (#07), not a written-in death
date. Adding `expiry` would duplicate #07's bloat mandate at the wrong layer.

### Validation — per-line, `union`-tolerant

A `.seed/scripts/seed-validate-memory.mjs` on the `seed-validate-issues.mjs` model.
It validates **each line independently** (valid JSON; required fields present;
`type` in the enum; `ts` parseable; `content` present iff not a `tombstone`;
`supersedes` present iff a control type) — **never whole-file structure**, so it is
immune to `union`-merged interleaving and append-only ordering. It **no-ops on an
absent log** (the `inactive` state has no file).

**Boundary:** #05 specifies the validator and its per-line contract and mandates
that it be enforced in the `Stop` gate + CI. #08 (pipeline integration) owns the
exact hook wiring. Validation only has work to do in the `active`/`local` states.

### Downstream consequences

- **#07** — its digest-rebuild logic must drop "hide entries past their expiry"
  (no such field now); it relies on `tombstone` + `ts` recency instead. Its body is
  trimmed to match.
- **#06** — owns the write-skill phrasing convention that enforces "both halves" in
  `content`, and appends `supersede`/`tombstone` control records for corrections.
- **#08** — wires the validator into the `Stop` gate and CI.
