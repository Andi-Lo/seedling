---
Title: Fix the unwired quality gate and its garbled failure message
Status: done
Blocked by: none
---

## What to build

Found while implementing ticket 02, and pre-existing to it: the `Stop` gate shipped in `9b91489` was never wired up, and the one piece of it that _was_ reachable had a live bug.

Three files (`.claude/hooks/run-quality-gate.mjs`, `.claude/hooks/lib/quality-gate-runner.mjs`, `.claude/hooks/lib/quality-gate-steps.mjs`) sat unreferenced by `.claude/settings.json`, which ran a shell one-liner instead. `GATE_STEPS` listed `npm --prefix packages/bikepacking-mcp` and `packages/web` steps for packages this repo does not have — copied from a consumer project without adapting.

The live bug is in `.claude/hooks/report-gate-failure.mjs`, which the shell one-liner _did_ pipe into: its CLI wrapper still called `buildGateFailureDecision` with one argument after the function's signature grew to two. Every real gate failure therefore rendered its reason as the entire captured output in the step-name slot, followed by a literal `undefined` — and it shipped to consumers through the manifest in that state.

## Acceptance criteria

- [x] `GATE_STEPS` lists this repo's actual gate steps, with no references to packages that do not exist here
- [x] `run-quality-gate.mjs` is wired into `.claude/settings.json`'s `Stop` hook in place of the shell one-liner
- [x] `report-gate-failure.mjs`'s CLI wrapper passes both arguments, so a failure reason names the step and carries the output
- [x] The three previously-unreferenced files ship through the dist manifest
- [x] `npm run format` and `npm run lint` pass

## Comments

Recorded retroactively. The work shipped in `ac8b3ad` on the ticket 02 branch before this ticket existed — it was originally written up as a Closure note on ticket 02, which mislabelled it, since none of it is information about ticket 02's own closure. This ticket is that record, corrected.
