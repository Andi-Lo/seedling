---
Title: Storage location and git merge strategy
Status: resolved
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

## Answer

Resolved against git's own documentation for the `union` driver (research:
`research/04-storage-and-merge.md`), plus #09's now-settled state model.

### Path & layout

`.seed/memory/log.jsonl`, alongside `.seed/issues/` and `.seed/scripts/`. One
flat file for v1 — no pre-partitioning by feature or date. #07 owns the only
mechanism that ever splits it (checkpoint + rotate into archive segments); this
ticket doesn't preempt that design by partitioning early.

### Merge strategy

```
.seed/memory/*.jsonl merge=union
```

Glob-scoped, not a hardcoded filename — matching the existing
`.seed/issues/INDEX.md merge=union` line's style — so a future rotated segment
(`.seed/memory/archive/2026-W34.jsonl`, per #07) inherits `union` automatically,
no `.gitattributes` edit per rotation. Confirmed against git's own docs
([gitattributes](https://git-scm.com/docs/gitattributes), "Built-in merge
drivers"): `union` is genuinely built into git — no driver registration, no
custom binary, survives a fresh clone by construction.

### Post-union hygiene

Git's own docs warn `union`'s result order is random ("this tends to leave the
added lines in the resulting file in random order and the user should verify
the result"). This confirms — doesn't newly require — what #05 already
specified: the digest **sorts by `ts` and dedups by `id`** at read time and
never trusts file order. No change needed there; this ticket's contribution is
confirming that requirement was load-bearing, not defensive extra care.

### Deletion vs. union — a runbook tightening for #06

`union` merges at hunk granularity: a genuinely **conflicting** hunk (both
branches touch the same region) is resolved by keeping lines from **both**
sides. Two independent tail-appends are normally non-conflicting and merge
cleanly, but a leak-deletion (removing one line) landing in the same hunk
region as a concurrent branch's nearby append can look like a conflicting hunk
— and `union`'s resolution for that case can **readmit the deleted line** from
the other branch's copy, silently defeating the deletion. This is a real,
narrow failure mode specific to the one write path where silently keeping a
secret is a security failure, not a cosmetic reorder.

**Tightens #06's leak-deletion runbook** with two steps, added to its existing
sequence (rotate → delete → record → history-rewrite), not replacing any of
them:

1. Sync to the latest remote state immediately before deleting the line, and
   push immediately after — shrinks the window a concurrent append could share
   a hunk with the deletion.
2. After the push (and after any merge), **grep the log for the deleted
   entry's `id`** as a mandatory verification step — git's own docs say to
   verify a `union` merge's result; for this one write path that verification
   is load-bearing, not optional.

### Downstream consequences

- **#06** — leak-deletion runbook gains the two steps above.
- **#07** — the glob-scoped attribute means rotation needs no merge-strategy
  work of its own; archive segments inherit `union` for free, though nothing
  ever writes to a frozen segment again in practice.
- **#09** — `state.json` (the activation marker) does **not** need `union`: it
  has a single writer per transition, not an append-only stream, so it's
  outside this ticket's merge-strategy scope.
