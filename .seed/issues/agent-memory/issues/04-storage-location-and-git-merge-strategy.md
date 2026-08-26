---
Title: Storage location and git merge strategy
Status: needs-triage
Blocked by: 09
---

Type: grilling

## Question

Exactly where under `.seed/` does the log live, and how do concurrent branches
reconcile without ever producing a merge conflict?

Already decided upstream: **committed** (not machine-local), **append-only**,
**JSONL**. Decide:

- **Path & layout** — a single `.seed/memory/log.jsonl`, or partitioned
  (per-feature, per-date, rotated)? Weigh against the read-path/bloat decision
  (#07).
- **Merge strategy** — register git's `union` merge driver via `.gitattributes`
  (e.g. `.seed/memory/*.jsonl merge=union`) so appended lines from both branches
  concatenate instead of conflicting. Confirm it is portable: the `.gitattributes`
  entry must land wherever `apply` installs the tracker, and `union` needs no
  custom driver binary (it is built in), so verify it survives a fresh clone.
- **Post-union hygiene** — ordering (sort by timestamp on read?) and dedup (by
  entry-id?) so a unioned file stays coherent when two branches appended
  independently.
- **Deletion vs. union** — how the leak-remediation deletion path (#06) coexists
  with union merge (a delete on one branch + append on another).

This ticket locks the mechanics of the **committed (`active`) state** —
`union` is the known answer; the `local` state is gitignored and has no merge
concern. Blocked by #09 (the state model decides how committed-vs-local is
expressed, which this builds on). Consult #06 (leak-deletion) and #07 (rotation).
