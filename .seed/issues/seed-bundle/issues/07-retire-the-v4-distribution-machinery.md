---
Title: Retire the v4 distribution machinery
Status: ready-for-agent
Blocked by: #06
---

## What to build

With `sync` and `migrate` in place, the v4 distribution machinery goes: the dist build and apply,
the manifest and its ownership classes, the base store, conflict handling, collision detection,
`backfill-base`, the force and interactive resolvers, `migrate-claude-md`, Ownership headers and
their parity tests, the `template` branch tooling (`release:template-branch`), and the `apply`,
`diff`, and `backfill-base` commands of the `bin/` entry. Tests that only guard that machinery go
with it.

Seedling's README describes v5's way in: `sync` for new and existing projects, `migrate` for a v4
consumer, and releasing as tagging a commit whose bundle is current. The release script stops
building or checking a `dist/`.

## Acceptance criteria

- [ ] None of the listed modules, commands, scripts, or their tests remain, and nothing imports them.
- [ ] The `bin/` entry exposes `sync` and `migrate` only.
- [ ] `migrate`'s tests still pass against their committed v4 fixture.
- [ ] Seedling's README covers installing with `sync`, migrating with `migrate`, and releasing, and no longer mentions `apply`, `dist/`, ownership classes, or the `template` branch.
- [ ] `npm run release` tags a release without building `dist/`.
- [ ] `npm run lint` and `npm run test:scripts` pass.
