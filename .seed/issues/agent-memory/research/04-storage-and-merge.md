# Storage location and git merge strategy — findings

Research feeding ticket `04-storage-location-and-git-merge-strategy.md`. The
mechanics were already assumed (`union` merge on a committed JSONL file); this
digs into git's own documentation for exactly what that guarantees and where it
doesn't, since #01/#06/#07 all lean on "union just concatenates appends" holding
up under real concurrent writers.

## 1. The `union` driver, per git's own docs

Primary source: [git-scm.com/docs/gitattributes](https://git-scm.com/docs/gitattributes),
"Built-in merge drivers":

> **union** — Run 3-way file level merge for text files, but take lines from
> both versions, instead of leaving conflict markers. This tends to leave the
> added lines in the resulting file in random order and the user should verify
> the result. Do not use this if you do not understand the implications.

Confirmed:

- **Built into git.** No `[merge "union"]` driver registration needed in local
  git config — matches this repo's own comment in `.gitattributes` ("`union` is
  a merge strategy built into git itself — no `[merge "union"]` registration
  needed") and its existing use for `.seed/issues/INDEX.md merge=union`. It is
  portable by construction: nothing to install, so it survives a fresh clone.
- **It is still a 3-way merge**, not a blind concatenation — it computes hunks
  against the merge-base same as any merge, then for each _conflicting_ hunk
  keeps both sides' lines instead of conflict-marking them. Non-conflicting
  hunks (e.g. one side untouched) merge normally.
- **Git's own docs warn the result order is random.** This is the one fact this
  design most needs to know, and it's already been designed around: #05's
  schema requires `ts` on every record and states "the digest sorts and
  recency-ranks on this" (`05-log-taxonomy-and-jsonl-entry-schema.md`) —
  i.e. the read path was already built to never trust file order. This research
  confirms that assumption was necessary, not just cautious.

## 2. A caveat the prior tickets hadn't named: deletion near a concurrent append

`union` merges at **hunk** granularity, not per-line independently of position.
Two branches both editing the _same_ file only get git's ordinary hunk-overlap
treatment — `union` changes what happens when hunks _conflict_ (both sides
touch the same region), not whether they can. For our shape:

- **Ordinary case — safe.** Branch A appends lines at EOF; branch B also
  appends different lines at EOF. These are typically two non-overlapping
  "insert past the same anchor point" hunks; git's merge machinery handles
  concurrent EOF-appends the way `union` is designed for — both sets of new
  lines survive.
- **The leak-deletion case — needs care.** #06's leak-deletion runbook deletes
  one line from the _middle or tail_ of `log.jsonl` on one branch, while another
  branch may be concurrently appending. If the deleted line sits in the same
  hunk region as where a concurrent branch's append is anchored (adjacent
  lines, small file, tail deletion right before a tail append), a 3-way merge
  can see that as a **conflicting hunk** — and `union`'s resolution for a
  conflicting hunk is to **keep lines from both sides**, which can readmit the
  very line the deletion was trying to remove, because the _other_ branch's
  version of that hunk still contains it.
- Git's own doc line — "the user should verify the result" — is the tell: this
  is a known, accepted risk of the driver in general, not something specific to
  our schema, but it lands squarely on the one write path (leak-deletion) where
  silently reintroducing the deleted content is a real security failure, not a
  cosmetic reordering.

**Implication for #06's runbook, not yet stated there:** leak-deletion should
not be treated as "just another commit" the way normal appends are. Concretely:
sync to the latest remote state immediately before deleting the line, push
immediately after, and — because git's own docs say to verify — grep the
merged/pushed `log.jsonl` for the deleted line's `id` as a mandatory last step
of the runbook, not an optional one. This doesn't change #06's steps, it
tightens the existing "delete the offending line" step with a verification
git's own documentation says is necessary for this driver generally.

## 3. Layout, informed by #07's rotation design

#07 (still open) proposes checkpoint+rotate: freeze the live log into an
archive segment (e.g. `log/2026-W34.jsonl`) and start a fresh `log.jsonl`. That
only works cleanly if the merge attribute is scoped to a **directory glob**,
not a single hardcoded filename, so a future rotated segment inherits `union`
without a `.gitattributes` edit per rotation:

```
.seed/memory/*.jsonl merge=union
```

matching the existing `.seed/issues/INDEX.md merge=union` line's style (one
attribute line, glob-scoped). Once a segment is frozen (per #07, nothing
appends to it again), the attribute is harmless-but-unused for that file — no
downside to a broad glob now versus narrowing it later.

## 4. What's still a genuine decision (not resolved by primary sources)

- **Exact path** — `.seed/memory/log.jsonl` is the obvious default (parallel to
  `.seed/issues/`, `.seed/scripts/`), but nothing forces that name.
- **Whether to partition by feature/date up front** vs. starting with one file
  and letting #07's rotation be the only partitioning mechanism. Git's docs
  don't bear on this — it's a bloat/retrieval trade-off (#07's territory this
  ticket shouldn't preempt).

See the chat proposal for a recommended default on each.
