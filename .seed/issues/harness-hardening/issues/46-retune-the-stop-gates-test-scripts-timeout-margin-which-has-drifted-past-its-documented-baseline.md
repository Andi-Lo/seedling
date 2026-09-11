---
Title: Retune the Stop gate's test:scripts timeout margin, which has drifted past its documented baseline
Status: ready-for-agent
Blocked by: none
---

## What to build

`DEFAULT_STEP_TIMEOUT_MS` in `.claude/hooks/lib/quality-gate-steps.mjs` caps `test:scripts` —
"the longest `GATE_STEPS` entry" — at 75s, with a comment stating it "runs ~41s healthy" and
reasoning that this leaves 15s of margin under the `Stop` hook's own 90s outer `timeout` in
`.claude/settings.json`, itself chosen to stay clear of Claude Code's own less-reliable outer
kill (`anthropics/claude-code#77078`).

Measured directly, twice, in one session on this machine: 81.8s and 73.1s — both well past the
documented "~41s healthy" baseline the margin was calibrated against, and close enough to the 75s
inner cap that `execSync`'s own timeout can plausibly fire on an ordinary run, not only a "loaded
machine." When that happens, the step is killed mid-run and reported as a generic gate failure —
indistinguishable from a real test failure, because `quiet-test-reporter.mjs` prints nothing
until its final summary line, so a timeout-killed run's captured output is just the `npm run`
preamble and its warnings.

Bringing the inner cap back in line isn't a one-line fix: raising `DEFAULT_STEP_TIMEOUT_MS` alone
eats into the 15s margin the comment reserves under the outer 90s hook timeout, which the same
comment says is the worse failure mode to hit. Investigate first — is the ~41s→~73–82s growth
from the test suite itself growing (722 tests today, and tickets 43–45 will add more), or an
environment factor — then bring the inner cap, the outer `.claude/settings.json` timeout, and the
documented margin back into a coherent relationship, or restructure `test:scripts` (e.g. split it
across more than one `GATE_STEPS` entry) so no single step sits this close to its own ceiling.

## Background

Found 2026-09-11 while investigating two `Stop`-hook `test:scripts` failures in the same session,
both reported with no diagnostic detail (just the `npm run` command echo and its `Unknown global
config` warnings — no pass/fail summary). Both times, running the identical command directly
reproduced cleanly: 722/722 passing. No code change in either session caused the failure; the
evidence points at the timeout margin itself, not a regression.

## Acceptance criteria

- [ ] `test:scripts`'s actual healthy runtime is measured and the `DEFAULT_STEP_TIMEOUT_MS`
      comment reflects current reality, not the stale ~41s baseline
- [ ] The 90s outer `.claude/settings.json` hook timeout and the inner per-step cap keep a real,
      documented margin between them
- [ ] A step killed by its own timeout is distinguishable, in what the `Stop` hook reports, from
      a step that genuinely failed
- [ ] `npm run format`, `npm run lint`, and `npm run test:scripts` all pass
