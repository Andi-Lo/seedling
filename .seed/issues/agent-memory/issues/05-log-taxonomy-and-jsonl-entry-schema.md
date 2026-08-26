---
Title: Log taxonomy and JSONL entry schema
Status: needs-triage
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
