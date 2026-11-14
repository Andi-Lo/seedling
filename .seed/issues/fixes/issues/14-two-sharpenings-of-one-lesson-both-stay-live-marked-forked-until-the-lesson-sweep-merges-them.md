---
Title: Two sharpenings of one lesson both stay live, marked forked, until the Lesson sweep merges them
Status: done
Blocked by: none
---

## What to build

Two branches that each sharpen the same lesson append two `supersede` records with the same target, and the `union` merge keeps both lines. `controlsByTargetOf` in `memory/digest.mjs` keeps only the newest control per target, so the older sharpening drops out of the catalog, `seed.mjs lessons` and `seed.mjs lesson` without a trace.

easy-crit hit this with two parallel agent worktrees. `ftp-watts` superseded `d59825c5` as `a14ae890`, `send-to-edge` superseded it as `f7bee438`, and on `main` `seed.mjs lesson a14ae890` reports no such lesson. Its addition, files created or appended through Bash, is lost.

Each supersede of a target starts its own branch of the lesson. A branch ending in a supersede is a live lesson; a branch ending in a tombstone is retracted, and its siblings stay live. `seed.mjs lessons` marks each live lesson that shares an ancestor with another as forked, naming the other, and the Lesson sweep merges the pair: one supersede holding both sharpenings, one tombstone for the other.

## Acceptance criteria

- [x] Two supersedes of one lesson both appear as live lessons, in the catalog and in `seed.mjs lessons`.
- [x] `seed.mjs lessons` marks each of them `forked with <id8>`, naming the other.
- [x] `seed.mjs lesson <id8>` prints either sharpening, and an id on their shared chain reports both.
- [x] A tombstone on one branch retracts that branch only; the other sharpening stays live.
- [x] The Lesson sweep in `reference/implement.md` merges a forked pair with one supersede and one tombstone.
- [x] `docs/memory.md`'s Merging section describes the fork and how it ends.

## Built

- `memory/digest.mjs` groups every control by its target and walks each lesson's corrections to every end, so each branch of a fork is a live entry carrying `forkedWith`, the ids of its live siblings. A tombstone ends its own branch; `findLesson` reports a retraction only when no live branch holds the prefix.
- `memory/applied.mjs`'s `formatLessons` adds `forked with <id8>` to a forked row.
- `digest.test.mjs` covers a fork, a tombstone on one branch, `findLesson` on either branch and on the shared original, and an unforked chain; `applied.test.mjs` covers the marker.
- `docs/memory.md` describes the fork under Merging, and the Lesson sweep's Match step in `reference/implement.md` ends it with one supersede and one tombstone.
- Replayed on easy-crit's log: `a14ae890` is live again, and both it and `f7bee438` read `forked with` the other.
