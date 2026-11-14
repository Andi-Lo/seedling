---
Title: The quality gate runs check-bundle only in seedling
Status: done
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

- [x] A consumer's Stop and close gate runs `validate` and `validate-memory` and not `check-bundle`.
- [x] Seedling's own Stop and close gate still runs `check-bundle` as a project step from `.seed/config.json`.
- [x] `instructions.md` and `quality-gate-hooks.md` list two built-in checks, and `scripts/lib/quality-gate-docs-parity.test.mjs` pins the new list.
- [x] Both host bundles carry the updated text.

## Built

- `builtInSteps()` in `.claude/skills/seed/scripts/gate/run-gate.mjs` returns the `issue frontmatter` and `memory log` checks only.
- Seedling's `.seed/config.json` lists `bundle contract` (`seed.mjs check-bundle`) as its first gate step, with no `on`, so Stop and close both run it.
- `docs/instructions.md`, its rendering `.claude/rules/seedling.md`, and `docs/quality-gate-hooks.md`'s `Stop` section name the two built-in checks; `quality-gate-hooks.md` says why a consumer's gate leaves `check-bundle` out. Each Host's bundle copies these docs on **Sync**, and the rules file renders from `instructions.md`.
- `run-gate.test.mjs` pins a consumer gate to the two built-ins at both moments; `gate-tiers-parity.test.mjs` pins seedling's own gate to `bundle contract` at both; `quality-gate-docs-parity.test.mjs` pins `builtInSteps()` to its two-entry mention map and checks both docs against it.

## Trackbacks

Lesson 2b6e6f8f applied: grepped every `*.test.mjs` for the reworded text; only the parity tests read it, and `seed.mjs close` runs the integration tier.
