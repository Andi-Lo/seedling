---
Title: A gate step can name the moments it runs at
Status: done
Blocked by: none
---

## What to build

The gate has one list of steps, and the Stop hook and `seed:close` both run all of it. A consumer cannot say "run this slow step at close, not on every turn".

A step in `.seed/config.json` gains an optional `on` list with the values `stop` and `close`. A step without `on` runs at both moments, as today. The Stop hook skips a step whose `on` omits `stop`; `seed:close` skips a step whose `on` omits `close`. Config validation rejects an empty list and an unknown moment as a consumer config error, naming the step. The Consumer config documentation describes the key.

The key serves the test tiers in #56, and any consumer with a slow step of their own can use it.

## Acceptance criteria

- [x] A step with `"on": ["close"]` is skipped by the Stop hook and run by `seed:close`.
- [x] A step with `"on": ["stop"]` runs in the Stop hook and is skipped by `seed:close`.
- [x] A step without `on` runs at both moments.
- [x] An unknown moment or an empty `on` list fails the gate as a consumer config error that names the step.
- [x] `skipIfUnchanged` still works on a step that has an `on` list.
- [x] The Consumer config docs and `quality-gate-hooks.md` describe `on`.
- [x] `npm run lint` and `npm run test:scripts` pass.

## Built

- `runGate(root, { moment, executeStep })` in `.claude/skills/seed/scripts/gate/run-gate.mjs` takes the moment (`stop` or `close`) and hands the executor only the steps whose `on` includes it. A step without `on`, and every built-in check, runs at both; a caller that names no moment gets every step. `runsAt` and `momentsError` sit beside it. A step whose `on` is empty, not a list, or holds another moment fails the gate as a `consumer config` error naming the step, at either moment.
- Entry points: the Stop gate in `hooks/registry.mjs` passes `stop`, and `tracker/close/close.mjs` passes `close`. The executor is unchanged: the filter runs before it, so `skipIfUnchanged` composes with `on`.
- Seams: `gate/run-gate.test.mjs` (moment filtering and the config error, through a fake executor), `gate/steps/executor.test.mjs` (`skipIfUnchanged` with `on`), `hooks/dispatch.test.mjs` (the Stop hook ignores a failing close-only step and blocks on a stop step), and `tracker/close/close-ritual.test.mjs` (`seed:close` runs a failing close step and ignores a failing stop-only step). Deleting the `moment` argument at either caller fails a test.
- Docs: `quality-gate-hooks.md` describes `on` in the step shape, a paragraph under the Stop gate, and the `gate.steps` key under Reconfiguring. No new file, so nothing for the manifest.
- Not used yet: nothing in this repo's `.seed/config.json` sets `on` until #56.
