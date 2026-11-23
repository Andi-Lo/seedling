---
Title: Retire migrate now that no consumer runs v4
Status: done
Blocked by: #07
---

## What to build

Velato, the last v4 consumer, runs v5.2.2 with its v4 leftovers removed, so `migrate` has no one
left to move. `migrate`, its frozen v4 table, its committed v4 fixture and its tests go, and the
`bin/` entry exposes `sync` only. `bump-consumers` stops recognising a v4 consumer: a checkout
with no bundle `VERSION` file fails like any other unreadable consumer.

The README, ARCHITECTURE.md, CONTEXT.md and the `bump-consumers` Skill describe `sync` as the only
installer command.

## Acceptance criteria

- [x] `bin/migrate/` is gone, `package.json`'s `files` names no file under it, and nothing imports it.
- [x] `seedling migrate` prints the usage line, which names only `sync`.
- [x] `bump-consumers` has no `needs-migrate` status, in code, tests, or its Skill.
- [x] README, ARCHITECTURE.md and CONTEXT.md name neither `migrate` nor its **Removed** and **Orphaned** outcomes.
- [x] `npm run lint` and `npm run test:scripts` pass.

## Built

- Deleted `bin/migrate/`: `migrate.mjs`, the frozen table `v4.mjs`, the `v4.1.1-consumer.tgz` fixture, and `migrate.integration.test.mjs`. `package.json`'s `files` lists `bin/seedling.mjs`, `bin/sync.mjs` and the bundle.
- `bin/seedling.mjs` dispatches `sync` and prints `Usage: seedling sync [--claude] [--pi]` for anything else.
- `installedState` in `scripts/lib/bump-consumers.mjs` reads the bundle `VERSION` files and the raw `package.json` text; a checkout with no bundle throws `no seedling bundle VERSION file found`, which `bumpAll` reports as `failed`. `bump-consumers.integration.test.mjs` covers that case.
- The `bump-consumers` Skill lists four statuses and finds consumers by their bundle `VERSION` file alone.
- README drops "Coming from v4"; ARCHITECTURE.md's installer is `sync` alone; CONTEXT.md drops **Removed** and **Orphaned**.
