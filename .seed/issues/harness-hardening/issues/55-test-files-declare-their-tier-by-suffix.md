---
Title: Test files declare their tier by suffix
Status: ready-for-agent
Blocked by: none
---

## What to build

664 of 868 tests finish in under 50 ms and take 3 s together. 116 tests take 145 s of the 164 s of summed test time. They live in a few files that spawn `seed.mjs`, `git` or `sync()` as child processes, so they are integration tests in the unit suite.

A test file declares its tier by name. `*.integration.test.mjs` is the integration tier; every other `*.test.mjs` is the fast tier. One helper, `testFiles(root, tier)`, computes each tier from the name and globs the same directories `test:scripts` globs today, so no list can drift. Three scripts use it: `test:scripts:fast`, `test:scripts:integration`, and `test:scripts`, which runs both and stays the full suite. The consumer suite still includes every file, since the names still end in `.test.mjs`.

The fast tier runs with a 10 s per-file budget. A file that exceeds it fails with a message telling the author to rename it `*.integration.test.mjs` or speed it up. A timing budget measures what matters, because some fast files legitimately use a git scratch repository and stay under 1 s.

These files move to the integration tier, from the profile of 2026-10-29: `bin/migrate/migrate.test.mjs`, `bin/sync.test.mjs`, `tracker/close/close-ritual`, `tracker/close/batch-ritual`, `tracker/start/ritual`, `hooks/dispatch`, `seed.test.mjs`, `gate/structure/structure`, `gate/steps/executor`, `scripts/lib/sync-default-branch` and `scripts/lib/reap`. The migrate test stays until the `migrate` command is retired.

## Acceptance criteria

- [ ] `testFiles(root, 'fast')` and `testFiles(root, 'integration')` partition every `*.test.mjs` the full suite runs today; a test pins that the two tiers together equal the full list and do not overlap.
- [ ] The eleven files above are renamed `*.integration.test.mjs`, with every reference to the old names updated (manifest entries, docs, consumer-suite expectations).
- [ ] `npm run test:scripts:fast` finishes in about 10 s on a quiet machine, and `npm run test:scripts` runs both tiers and passes.
- [ ] A fast-tier file that exceeds the 10 s budget fails with the rename-or-speed-up message, shown by a test.
- [ ] The "every test is in the consumer suite" guard still passes with the renamed files.
- [ ] A short section in the testing docs states the naming rule: a file that spawns `seed.mjs`, `git` or `sync()` is integration.
- [ ] `npm run lint` passes.
