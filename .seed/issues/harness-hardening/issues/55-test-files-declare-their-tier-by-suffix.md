---
Title: Test files declare their tier by suffix
Status: done
Blocked by: none
---

## What to build

664 of 868 tests finish in under 50 ms and take 3 s together. 116 tests take 145 s of the 164 s of summed test time. They live in a few files that spawn `seed.mjs`, `git` or `sync()` as child processes, so they are integration tests in the unit suite.

A test file declares its tier by name. `*.integration.test.mjs` is the integration tier; every other `*.test.mjs` is the fast tier. One helper, `testFiles(root, tier)`, computes each tier from the name and globs the same directories `test:scripts` globs today, so no list can drift. Three scripts use it: `test:scripts:fast`, `test:scripts:integration`, and `test:scripts`, which runs both and stays the full suite. The consumer suite still includes every file, since the names still end in `.test.mjs`.

The fast tier runs with a 10 s per-file budget. A file that exceeds it fails with a message telling the author to rename it `*.integration.test.mjs` or speed it up. A timing budget measures what matters, because some fast files legitimately use a git scratch repository and stay under 1 s.

These files move to the integration tier, from the profile of 2026-10-29: `bin/migrate/migrate.test.mjs`, `bin/sync.test.mjs`, `tracker/close/close-ritual`, `tracker/close/batch-ritual`, `tracker/start/ritual`, `hooks/dispatch`, `seed.test.mjs`, `gate/structure/structure`, `gate/steps/executor`, `scripts/lib/sync-default-branch` and `scripts/lib/reap`. The migrate test stays until the `migrate` command is retired.

## Acceptance criteria

- [x] `testFiles(root, 'fast')` and `testFiles(root, 'integration')` partition every `*.test.mjs` the full suite runs today; a test pins that the two tiers together equal the full list and do not overlap.
- [x] The eleven files above are renamed `*.integration.test.mjs`, with every reference to the old names updated (manifest entries, docs, consumer-suite expectations).
- [x] `npm run test:scripts:fast` finishes in about 10 s on a quiet machine, and `npm run test:scripts` runs both tiers and passes.
- [x] A fast-tier file that exceeds the 10 s budget fails with the rename-or-speed-up message, shown by a test.
- [x] The "every test is in the consumer suite" guard still passes with the renamed files.
- [x] A short section in the testing docs states the naming rule: a file that spawns `seed.mjs`, `git` or `sync()` is integration.
- [x] `npm run lint` passes.

## Built

- `scripts/lib/test-tiers.mjs` — maintainer-only test machinery beside `consumer-test-suite.mjs`. Entry points: `testFiles(root, tier)` and `allTestFiles(root)` glob the directories `test:scripts` covered and sort each file by name; `runTestFiles(files, { budgetMs })` runs them through node:test's `run()` with the quiet reporter, concurrency 2 and the 90 s per-test timeout, and fails a fast-tier file whose own run exceeds the budget; `runsCommandEndToEnd(root, file)` flags a file that names `seed.mjs`, `sync.mjs` or `seedling.mjs` as a quoted path, directly or through an imported `*.test.mjs` fixture.
- `scripts/run-tests.mjs <fast|integration|all>` — the CLI behind `test:scripts:fast`, `test:scripts:integration` and `test:scripts`. The integration tier carries no budget; `all` holds its fast files to it.
- Seam: `scripts/lib/test-tiers.test.mjs` pins the partition, that the full suite holds every consumer-suite test, the end-to-end scan against the repo and against scratch fixtures, and the budget message through a child-process run.
- Renamed to `*.integration.test.mjs`: the eleven files named above, plus nine the definition reached once it was written down — `release-flow` and `hooks/trust` (they test seedling's code against real git), `format-and-index`, `draft`, `new-issue`, `check-ticket`, `regen-index-after-merge` and `frozen-hook-block-parity` (they run `seed.mjs` end to end), and `tracker/start/ritual-fixture` (a fixture only integration tests import).
- Placement decision: the tier is defined by what a test exercises — a command end to end, or seedling's code against the real git or shell — not by "spawns a process". About a dozen fast files build a git scratch repository only as a fixture; they are unit tests and stay fast. Agreed with the user mid-Issue.
- Placement decision: the naming rule lives in `ARCHITECTURE.md` under Maintainer-only → Test tiers, beside the Tests row; seedling has no maintainer testing doc, and the shipped `reference/testing.md` reaches consumers.
- `consumer-test-suite.mjs`: `MAINTAINER_ONLY_NAME` accepts an optional `.integration` before `.test.mjs`, so a `-parity.integration.test.mjs` stays maintainer-only; `test-tiers.test.mjs` joins `SCRIPTS_LIB_EXCLUDES`. Manifest exclude entries follow the renames and list the three new files. README's script table gains the two tier scripts.
- Measured on this Windows machine: `test:scripts:fast` 9.7 s (723 tests), `test:scripts:integration` 1 m 43 s (252 tests), `test:scripts` 1 m 47 s.

## Trackbacks

- The fast tier with the Issue's eleven files measured 16 s, not about 10 s: eighteen more fast files start git or node, and starting processes is the whole cost (the 51 files that start none run in 2.5 s). The user stopped the build to ask whether the names told the truth; the tier was redefined by what a test exercises.
- The budget test first ran `runTestFiles` under `node -e`: `run()` hands its execArgv to every test process, so each child re-ran the eval code and no per-file summary arrived. Fixed by spawning a driver file.
- The end-to-end scan first flagged prose (`` `seed.mjs` `` in a comment), then its own test file's fixture strings, then threw on an import written inside a fixture string. Fixed by requiring a quoted path, assembling the fixture names from parts, and skipping import targets absent on disk.
- A `sed` edit of the `MAINTAINER_ONLY_NAME` regex silently did not apply; redone with Edit.
- `seed:close` failed at its git step: the renames leave staged removals of the old paths, and its `git add` re-adds them (open defect #58, which names `git rm`; `git mv` hits it too). Committed by hand with the `Ticket:` trailer and released the claim by hand.
