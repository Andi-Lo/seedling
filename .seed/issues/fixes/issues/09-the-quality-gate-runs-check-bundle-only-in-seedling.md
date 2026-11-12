---
Title: The quality gate runs check-bundle only in seedling
Status: ready-for-agent
Blocked by: none
---

## What to build

`builtInSteps()` in `.claude/skills/seed/scripts/gate/run-gate.mjs` lists `check-bundle` beside `validate` and `validate-memory` with no guard, so every consumer's Stop and close gate runs it. In a consumer the bundle is a byte copy `sync` overwrites, so the check only re-confirms a release seedling's own gate already passed before tagging. It costs a spawn on every Stop and close in every consumer, and fixes/07 names it as repeated work in the integration tests.

Make `check-bundle` a project step of seedling instead of a built-in:

- `builtInSteps()` returns `validate` and `validate-memory` only.
- Seedling's `.seed/config.json` gains a `bundle contract` gate step running `node .claude/skills/seed/scripts/seed.mjs check-bundle`, so seedling's own Stop and close still check the bundle it authors.
- `seed.mjs check-bundle` stays a command; a consumer can still run it by hand or add it as a step.
- The shipped docs name two built-in checks: `docs/instructions.md` (rendered into `.claude/rules/seedling.md`) and `docs/quality-gate-hooks.md`'s step table.

The gate built `check-bundle` in as part of seed-bundle issue 03; seed-bundle's spec gives a maintainer-facing reason and no consumer-facing one.

## Acceptance criteria

- [ ] A consumer's Stop and close gate runs `validate` and `validate-memory` and not `check-bundle`.
- [ ] Seedling's own Stop and close gate still runs `check-bundle` as a project step from `.seed/config.json`.
- [ ] `instructions.md` and `quality-gate-hooks.md` list two built-in checks, and `scripts/lib/quality-gate-docs-parity.test.mjs` pins the new list.
- [ ] Both host bundles carry the updated text.
