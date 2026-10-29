---
Title: A gate step can name the moments it runs at
Status: ready-for-agent
Blocked by: none
---

## What to build

The gate has one list of steps, and the Stop hook and `seed:close` both run all of it. A consumer cannot say "run this slow step at close, not on every turn".

A step in `.seed/config.json` gains an optional `on` list with the values `stop` and `close`. A step without `on` runs at both moments, as today. The Stop hook skips a step whose `on` omits `stop`; `seed:close` skips a step whose `on` omits `close`. Config validation rejects an empty list and an unknown moment as a consumer config error, naming the step. The Consumer config documentation describes the key.

The key serves the test tiers in #56, and any consumer with a slow step of their own can use it.

## Acceptance criteria

- [ ] A step with `"on": ["close"]` is skipped by the Stop hook and run by `seed:close`.
- [ ] A step with `"on": ["stop"]` runs in the Stop hook and is skipped by `seed:close`.
- [ ] A step without `on` runs at both moments.
- [ ] An unknown moment or an empty `on` list fails the gate as a consumer config error that names the step.
- [ ] `skipIfUnchanged` still works on a step that has an `on` list.
- [ ] The Consumer config docs and `quality-gate-hooks.md` describe `on`.
- [ ] `npm run lint` and `npm run test:scripts` pass.
