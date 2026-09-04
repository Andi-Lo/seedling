---
Title: seedling apply crashes with UNKNOWN when a scanner maps the version marker mid-run
Status: done
Blocked by: none
---

## What to build

Reported from the velato consumer: `npm run seed:update` (v2.5.0 → v2.5.1) died with

```
Error: UNKNOWN: unknown error, open 'I:\workspace\velato\.seedling-version'
    at writeVersionMarker (scripts/lib/dist-apply.mjs:215)
    at record (scripts/lib/dist-apply.mjs:339)
    at applyDist (scripts/lib/dist-apply.mjs:345)
errno: -4094, code: 'UNKNOWN', syscall: 'open'
```

The marker on disk already read `ref: v2.5.1` with 214 entries, and the same write
succeeded moments later by hand, so the refusal was transient.

Root cause: `writeVersionMarker()` in `scripts/lib/dist-apply.mjs` does a truncating
`writeFileSync` on `.seedling-version` once per applied file — deliberately, so an
interrupted run never leaves already-written files under stale hashes — and tolerates
no transient refusal. Windows rejects a truncating open while another process holds a
memory mapping on the file (`ERROR_USER_MAPPED_FILE`, which libuv does not map, so Node
reports `UNKNOWN -4094`); a share-locked handle yields `EBUSY` the same way. Real-time
scanners (Defender was on for the reporting machine) map a freshly written file for a
few milliseconds, and a run rewrites the same 24 KB file 20–30 times in that window.
Reproduced deterministically by holding a .NET or Python memory mapping on the marker
while `applyDist` runs. Confidence: High.

Dead end checked and rejected: writing to a temp file and renaming over the marker. The
rename fails with `EPERM` against the very same holders — and against any open handle on
the target, even one that allows writers — so it is strictly more fragile than the
truncating write it would replace.

Fix: `writeVersionMarker` retries the write with a short synchronous back-off when the
error code is `UNKNOWN`, `EBUSY`, or `EPERM`, bounded to about two seconds, and rethrows
anything that outlasts the budget or carries any other code. No change to the
one-rewrite-per-file design.

## Acceptance criteria

- [x] `scripts/lib/dist-apply.test.mjs` gains a test that holds a memory mapping on the marker
      while `applyDist` runs, fails with `UNKNOWN` before the fix, and passes after it.
- [x] `node bin/seedling.mjs apply` completes against a target whose marker is mapped by
      another process for a few hundred milliseconds, and the marker records the new ref.
- [x] A marker write that keeps failing (a hidden-attribute marker on Windows, which makes every
      truncating open fail with `EPERM`) still throws once the retry budget is spent, after about
      two seconds — the retry never masks a persistent failure.
