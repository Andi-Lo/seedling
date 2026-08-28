---
Title: apply strands consumers when the version marker desyncs from the applied tree
Status: done
Blocked by: none
---

## What to build

A consumer (velato) bumped to `v2.3.0` and ran `npx seedling apply`. It wrote
`.claude/hooks/lib/quality-gate-decision.mjs` but skipped
`.claude/hooks/lib/report-gate-failure.mjs` — the file the first one imports
`buildForeignClaimWarning` from — and the consumer's test suite broke at
import time. The skipped file had never been locally edited: its bytes were
exactly the v2.0.0/v2.1.0 release content (`6042f45b…`). But the consumer's
`.seedling-version` recorded `6b5d4664…` for it — which is not garbage
either: it is byte-exact the version master shipped between Aug 17
(`57eb14e`) and Aug 24 (`9b91489`). An earlier apply really wrote and
recorded that version; the tree later moved on while the marker entry stayed
behind.

Root cause is structural, two halves, both in `scripts/lib/dist-apply.mjs`:

1. **The marker write is not durable.** All files are written first
   (lines 96–117), the marker once at the very end (line 124). Any
   interruption in between — the `package.json` merge throwing on a
   malformed consumer file (line 105–108), an `EPERM` on a locked file
   mid-loop, Ctrl+C — leaves every already-written file recorded under its
   _previous_ hash.

2. **Desync is unrecoverable and silent.** `classify` (lines 85–88) knows
   only two states, so marker ≠ disk always reads as "locally edited" —
   even when the disk content is byte-identical to what apply is about to
   write. The stale entry is carried forward on every run (line 119), so
   one desync strands the file forever. Even the correct manual workaround
   (copying the shipped file out of `node_modules/seedling` verbatim) does
   not heal it: the marker still holds the stale hash, so the _next_
   version bump skips the file again.

Fix both halves:

- Record each written file's checksum in the marker _as it is written_, so
  an interrupted apply can no longer strand what it already wrote. The
  per-file hashes are the load-bearing state; `ref`/`appliedAt` stay
  best-effort.
- Give `classify` a third state: marker ≠ disk but disk = incoming dist
  content means the file already _is_ the shipped content — resync the
  marker entry and report it distinctly (repaired), instead of skipping it
  as locally edited. Genuinely edited files (disk matches neither) keep
  today's skip behaviour exactly.

Out of scope, suggested as separate tickets (per the handoff, the guard must
not close as a duplicate of this cause):

- apply failing loudly when a file it writes imports from a file it
  skipped (second occurrence of this failure shape; v2.0.0 did it with
  `skills-contract.mjs` → `dist-build.mjs`).
- `seed:close`'s `stageAll` sweeping stray untracked files it was never
  told about (the Chromium `debug.log` case, commit `93d7c31`).

## Acceptance criteria

- [x] An `applyDist` run that throws after writing files (e.g. the
      `package.json` merge fails on a malformed consumer file) still
      records the checksums of every file it wrote; the next apply
      classifies those files as updates, not locally-edited skips
- [x] A target file whose bytes equal the incoming dist content but whose
      marker entry is stale or missing gets its marker entry resynced and
      is reported as repaired, not skipped — and a subsequent apply with
      newer dist content updates it normally
- [x] A genuinely locally-edited file (disk matches neither the marker nor
      the incoming content) is still skipped and reported exactly as today
- [x] The regression tests for the two new behaviours live in
      `scripts/lib/dist-apply.test.mjs` and pass; the existing dist-apply
      tests stay green
