---
Title: The per-test timeout grows with the suite instead of holding at 30s
Status: done
Blocked by: none
---

## What to build

`test:scripts` runs every test under `--test-timeout=30000`. `consumer-test-suite.test.mjs` installs and runs the consumer suite in one test, and that test grows with every consumer-facing test file. It reached about 29.8s on an idle machine during the batch-workflow Batch, so the Stop gate failed under ordinary load. Holding the suite at 30s would mean deleting tests or adding speed hacks. Found while working batch-workflow #03–#05; it predates that Batch.

Raise the per-test timeout so it still catches a hung test but no longer fails a slow one. The new limit stays well inside the Stop hook's own 180s budget.

## Acceptance criteria

- [x] `test:scripts` and `test:scripts:own` run with `--test-timeout=90000`.
- [x] `npm run test:scripts` passes.

## Built

- `package.json` — `test:scripts` and `test:scripts:own` pass `--test-timeout=90000`. No new files, entry points or seams.
- Placement decision: 90s is three times the slowest test file today, which is `consumer-test-suite.test.mjs` at about 30s. A hung test still fails, and with time left inside the Stop hook's 180s budget.
