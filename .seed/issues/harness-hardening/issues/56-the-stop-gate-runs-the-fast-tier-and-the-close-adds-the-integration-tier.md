---
Title: The Stop gate runs the fast tier and the close adds the integration tier
Status: done
Blocked by: #54, #55
---

## What to build

With the tiers from #55 and the `on` key from #54, the project's own gate stops paying for the integration tier on every edit turn. `.seed/config.json` replaces its single `test:scripts` step with two: `test:scripts:fast`, which runs at both moments, and `test:scripts:integration`, which runs only at `close`. An edit turn then takes about 10 s of tests plus lint, and `seed:close` runs both tiers.

The gate's timing assumptions follow. `DEFAULT_STEP_TIMEOUT_MS` and the "73–90 s healthy" comment in the step executor describe the new baselines per tier, and `quality-gate-hooks.md` states which tier runs when. The 45 s `--test-timeout` from `f7c1871` lives only on the unmerged lean-pipeline branch; this ticket works against whichever timeout is on `master` when it starts, and sets the per-tier limits so that no file exceeds them when the suite runs alone.

Release already runs the full suite plus the installed-package check from #53.

## Acceptance criteria

- [x] The Stop hook runs lint and `test:scripts:fast`, and does not run the integration tier.
- [x] `seed:close` runs lint, `test:scripts:fast` and `test:scripts:integration`, and refuses the close when either fails.
- [x] An edit turn's gate takes about 10 s of tests on a quiet machine; the measured times for the Stop gate and for `seed:close` are recorded in `## Built`.
- [x] The step executor's default timeout and its baseline comment match the measured per-tier times.
- [x] `quality-gate-hooks.md` and the Consumer config docs describe the two moments and the two tiers.
- [x] `npm run lint` and `npm run test:scripts` pass.

## Built

- `.seed/config.json` — the `test:scripts` step becomes `test:scripts:fast` (no `on`, so both moments) and `test:scripts:integration` (`"on": ["close"]`). Both keep `skipIfUnchanged`.
- Seam: `scripts/lib/gate-tiers-parity.test.mjs` drives `runGate` over seedling's own config with a recording executor: the Stop moment runs lint and the fast tier and never the integration tier; the close runs lint and both tiers; a failure in either tier refuses the close, naming the step. Removing `on` from the integration step fails it. The `-parity` name keeps it out of the consumer suite; listed in `MANIFEST.exclude`.
- `gate/steps/executor.mjs` — `DEFAULT_STEP_TIMEOUT_MS` stays 150 s: one timeout serves every step, and the slowest is the integration tier at close, about 105 s healthy. Its comment states both tier baselines and no longer names a hook budget figure; the margin test reads the real outer timeout from `.claude/settings.json` (300 s).
- `quality-gate-hooks.md` — the Stop section lists seedling's three steps, gains a paragraph on the two tiers and the two moments with the shared timeout, and the `gate.steps` entry under Reconfiguring shows the fast/close split as a pattern for consumers. The listing drops a `skills contract` step that `.seed/config.json` does not have. The caveat on re-running steps names `on`.
- Measured on this Windows machine with the gate cache cleared, through `runGate`: Stop gate 12.4 s (lint 3.1 s, `test:scripts:fast` 9.0 s); `seed:close` gate 109.6 s (adds `test:scripts:integration` at 97.2 s).
