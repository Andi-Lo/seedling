---
Title: The Stop gate runs the fast tier and the close adds the integration tier
Status: ready-for-agent
Blocked by: #54, #55
---

## What to build

With the tiers from #55 and the `on` key from #54, the project's own gate stops paying for the integration tier on every edit turn. `.seed/config.json` replaces its single `test:scripts` step with two: `test:scripts:fast`, which runs at both moments, and `test:scripts:integration`, which runs only at `close`. An edit turn then takes about 10 s of tests plus lint, and `seed:close` runs both tiers.

The gate's timing assumptions follow. `DEFAULT_STEP_TIMEOUT_MS` and the "73–90 s healthy" comment in the step executor describe the new baselines per tier, and `quality-gate-hooks.md` states which tier runs when. The 45 s `--test-timeout` from `f7c1871` lives only on the unmerged lean-pipeline branch; this ticket works against whichever timeout is on `master` when it starts, and sets the per-tier limits so that no file exceeds them when the suite runs alone.

Release already runs the full suite plus the installed-package check from #53.

## Acceptance criteria

- [ ] The Stop hook runs lint and `test:scripts:fast`, and does not run the integration tier.
- [ ] `seed:close` runs lint, `test:scripts:fast` and `test:scripts:integration`, and refuses the close when either fails.
- [ ] An edit turn's gate takes about 10 s of tests on a quiet machine; the measured times for the Stop gate and for `seed:close` are recorded in `## Built`.
- [ ] The step executor's default timeout and its baseline comment match the measured per-tier times.
- [ ] `quality-gate-hooks.md` and the Consumer config docs describe the two moments and the two tiers.
- [ ] `npm run lint` and `npm run test:scripts` pass.
