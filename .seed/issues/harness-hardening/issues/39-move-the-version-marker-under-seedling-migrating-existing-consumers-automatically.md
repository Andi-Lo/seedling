---
Title: Move the version marker under .seedling/, migrating existing consumers automatically
Status: done
Blocked by: none
---

## What to build

Move apply's version-marker bookkeeping file from the root `.seedling-version` dotfile to
`.seedling/version`, alongside the `.seedling/base/` and `.seedling/conflicts/` directories the
same apply machinery already owns — so a consumer's repo root carries one apply-machinery
directory instead of a directory plus a lookalike stray dotfile sitting next to `.claude/`,
`.seed/`, and `.seedling/`.

**Recommended approach: make the move self-migrating inside `readVersionMarker`/
`writeVersionMarker`.** Every code path that touches this file goes through exactly those two
functions in `scripts/lib/dist-apply.mjs` (confirmed by grep — `backfill-base.mjs` calls the same
two exported functions rather than touching the path itself). `readVersionMarker` reads
`.seedling/version` when present, and falls back to reading the legacy root `.seedling-version`
when it isn't — so an existing consumer's already-committed marker is read as-is on the very first
apply after upgrading, never misread as a fresh install (the exact stranding shape ticket 24
fixed, at the scale of every consumer at once, is what a naive "just change the constant" version
of this ticket would reproduce). `writeVersionMarker` always writes the new location and, once
written, removes the legacy file if it's still there. Because `record()` already calls
`writeVersionMarker` durably after every file it writes (ticket 24), and `applyDist` calls it at
least once even on a fully-no-op run (the "nothing to write" trailing write), migration completes
on the very first live (non-`--dry-run`) apply a consumer runs post-upgrade — no separate command
to remember, and a crash between the two writes never leaves a run with neither file readable,
since the new file is written before the old one is removed.

This deliberately departs from `seedling migrate claude-md`'s shape, which is the closest
precedent in this codebase for a legacy-layout migration. CLAUDE.md is `config`-class, so apply is
normally forbidden from writing it at all — its migration has to be a separate opt-in command
(`seedling migrate claude-md`) because apply's own policy is hands-off for that file. The version
marker isn't a shipped, ownership-classed file at all: it's absent from `MANIFEST.classes` and
every tier in `scripts/lib/dist-manifest.mjs` (`copy`/`stub`/`merge`) — apply owns it outright and
already rewrites it unconditionally on every run. There's no policy standing in the way of moving
it transparently, so there's no reason to add the friction a config-file migration needs for a
different reason.

Two alternatives weighed:

- **An explicit `seedling migrate version-marker` command**, mirroring `migrate claude-md`
  literally. Rejected as primary: it would leave every consumer who never runs it stuck on the
  root dotfile indefinitely, defeating the tidiness this ticket exists for, for a file apply
  already has unconditional read/write authority over on every single run.
- **Leave `.seedling-version` where it is and only document the inconsistency.** Rejected: the
  layout is confusing on its own terms (this ticket's whole premise), and the self-migrating move
  costs one conditional branch on the read side and one `rmSync` on the write side — cheap
  relative to leaving it in place.

`.seedling/base/` and `.seedling/conflicts/` are untouched by this ticket — they're already where
the tidy-up wants everything to live; this is a marker-only move. Checked against the
`harness-node-modules` idea noted in this ticket's brief: `dist-apply.mjs` operates purely against
a `targetDir` filesystem path handed to it by the CLI (`process.cwd()`); nothing about where
apply's own code executes from enters into where this per-consumer state lives, so no technical
entanglement was found between the two efforts, and this ticket proceeds now rather than waiting
on it.

`--dry-run` stays silent about the pending migration. Dry-run's contract is a preview of the file
plan (`toCreate`/`toUpdate`/etc.); the marker's `ref`/`appliedAt` refresh has never been part of
that report either, and this migration is the same kind of invisible bookkeeping.

## Acceptance criteria

- [x] `readVersionMarker(targetDir)` reads `.seedling/version` when it exists; when absent but the
      legacy root `.seedling-version` exists, reads and returns that file's marker unchanged
      instead of the empty `{ ref: null, appliedAt: null, files: {} }` default
- [x] `writeVersionMarker(targetDir, marker)` writes only `.seedling/version` — creating the
      `.seedling/` directory first if it doesn't exist yet, since the "nothing to write" trailing
      write in `applyDist` can reach `writeVersionMarker` without any prior `writeBaseBlob` call
      having created that directory in the same run — and removes the legacy `.seedling-version`
      file if it still exists, in the same call
- [x] A target with only the legacy file migrates on the first non-dry-run call that reaches
      `writeVersionMarker` (via `applyDist` or `backfillFromSource`): the legacy file is gone
      afterward, and `.seedling/version` carries the same `files` map plus whatever this run
      changed
- [x] A target with only the legacy file, under `dryRun: true`, is left completely untouched —
      neither file is created, moved, or deleted, matching `dryRun`'s existing no-write contract
- [x] A target with neither file behaves exactly as today: reads as empty, and after a live run
      only `.seedling/version` exists
- [x] A target that has both files reads the new one and ignores the legacy one's content, then
      removes the legacy one on the next write
- [x] The existing `dist-apply.test.mjs` assertions, which already reference the exported
      `VERSION_MARKER_FILE` constant rather than a hardcoded `'.seedling-version'` string
      (confirmed: all 26 occurrences in that file go through the constant), keep passing unchanged
      once the constant's value changes to `.seedling/version`
- [x] New regression tests for the four migration scenarios above live in
      `scripts/lib/dist-apply.test.mjs`
- [x] README's "Updating later" section names the new `.seedling/version` location and states that
      the move happens automatically on the next apply, with no consumer action required
- [x] `dryRun: true`'s report output makes no mention of the pending marker migration — consistent
      with dry-run never reporting the marker's `ref`/`appliedAt` refresh either
- [x] `npm run test:scripts` passes
