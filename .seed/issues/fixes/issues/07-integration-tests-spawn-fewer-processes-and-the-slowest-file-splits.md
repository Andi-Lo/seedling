---
Title: Integration tests spawn fewer processes and the slowest file splits
Status: done
Blocked by: none
---

## What to build

The integration tier takes about 92 s at eight files at once (commit `de68f38`), against the gate's 150 s step limit (`DEFAULT_STEP_TIMEOUT_MS` in `.claude/skills/seed/scripts/gate/steps/executor.mjs`). Its time goes to process spawns, about 45 ms each on Windows, and the slowest file sets the floor. Measured one file at a time on 2026-11-05:

| s    | file                                                                          |
| ---- | ----------------------------------------------------------------------------- |
| 66.1 | `.claude/skills/seed/scripts/tracker/close/close-ritual.integration.test.mjs` |
| 34.1 | `bin/migrate/migrate.integration.test.mjs`                                    |
| 29.9 | `.claude/skills/seed/scripts/tracker/close/batch-ritual.integration.test.mjs` |
| 29.5 | `.claude/skills/seed/scripts/hooks/dispatch.integration.test.mjs`             |

Where the time goes:

- **A fresh scratch repository per test:** `makeRepo` in `tracker/start/ritual-fixture.integration.test.mjs` makes six git calls, about 0.4 s. close-ritual calls it 33 times.
- **Each `seed.mjs close` starts seven node processes,** about 1.5–1.9 s: the close, `check-ticket`, the three built-in gate steps through a shell (`gate/run-gate.mjs`), `index`, and `check-structure`. close-ritual runs about 36 closes.
- **`check-bundle` re-checks the real bundle on every close and Stop in every test,** though its result cannot change within a run.
- **Each hook spawn costs 330–390 ms,** mostly `git rev-parse` in `hooks/hook.mjs` and `trust.mjs`; dispatch fires about 30.
- **migrate's 18 tests each copy, commit, and sync a 508-file v4 consumer.**

Fixes, in order of time saved for the effort:

1. Split close-ritual into two or three files, so the floor drops from about 66 s to about 30 s.
2. Let a scratch repository replace the built-in gate steps, through an injected step runner or an environment variable, keeping one end-to-end close that runs the real gate.
3. Build one template repository per file and copy it per test, as migrate already does.
4. Move dispatch cases that check only output parsing to the fast tier, calling `dispatch()` directly.

The `executor.mjs` comment's "about 105s healthy" figure predates commit `de68f38`; restate it from a fresh measurement.

## Acceptance criteria

- [x] No integration file takes more than 35 s on its own.
- [x] `npm run test:scripts:integration` finishes in under 75 s on a 16-core Windows machine, half the gate's step limit.
- [x] A test that closes in a scratch repository runs the built-in gate only where the gate is its subject.
- [x] The `executor.mjs` timeout comment states the tier's measured time.
- [x] Every integration test still passes, with no assertion weakened.

## Built

- `runGate` in `gate/run-gate.mjs` leaves out the built-in checks when its `env` sets `SKIP_BUILT_IN_STEPS_ENV` (`SEED_SKIP_BUILT_IN_GATE_STEPS`) to `1`; `run-gate.test.mjs` covers both sides.
- The ritual fixture's `run()` sets that variable unless a test passes `builtInGate: true`; the close-ritual test that asserts the bundled commit is the one end-to-end close through the real gate.
- The fixture's `makeRepo` builds one template repository per ticket content per test file and copies it per test.
- `close-ritual.integration.test.mjs` keeps staging, withholding and `--note-file` commits; `close-lessons.integration.test.mjs` takes the Lessons-shown cases and `close-refusals.integration.test.mjs` the refusals and gate failures.
- Measured on 16 cores: the tier dropped from 100 s to 70 s; the slowest files are migrate and bump-consumers at 31 s, close-ritual and dispatch at 30 s. Moving dispatch cases to the fast tier was not needed to meet either budget.
