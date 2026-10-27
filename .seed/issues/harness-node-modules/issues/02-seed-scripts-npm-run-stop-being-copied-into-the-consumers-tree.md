---
Title: seed scripts npm run stop being copied into the consumer's tree
Status: wontfix
Blocked by: none
---

## What to build

Generalizes the same `MANIFEST.consumerScripts` rename mechanism ticket 01 applies to
`scripts/*.mjs` (extending the already-shipped `test:scripts:consumer` → `test:scripts`
precedent) to every `seed:*` npm-run command backed by `.seed/scripts/*.mjs`: `seed-new-issue`,
`seed-draft`, `seed-validate`, `seed-check-ticket`/`seed-check-ticket-hook`, `seed-start`,
`seed-close`, `seed-session-hook`, `seed-memory-state`, `seed-validate-memory`, `seed-remember`,
and their `.seed/scripts/lib/*.mjs` siblings — plus `.seed/ui/generator.mjs` and `server.mjs`
(backing `npm run seed:ui`).

None of these can move into `MANIFEST.exclude` without first fixing the one piece of this
subtree that isn't yet safe to run from `node_modules/seedling`: `.seed/ui/generator.mjs` and
`server.mjs` currently derive `repoRoot` as `join(__dirname, '..', '..')` — two directories up
from the file's own location. That's correct only while the file is copied to
`<consumer>/.seed/ui/`; once it instead lives at `<consumer>/node_modules/seedling/.seed/ui/`,
the same computation lands on `node_modules/seedling` itself, and `seed-ui` would silently serve
seedling's own dogfooding `.seed/issues/` tickets and write `data.json` into the installed
package instead of the consumer's tree. The rest of `.seed/scripts/` already resolves its root
via `repoRoot(process.cwd())` (`scripts/lib/seed-git.mjs`, shelling out to
`git rev-parse --show-toplevel`) and needs no change — `npm run` already sets `cwd` to the
consumer's own package root, so this is a direct, mechanical port of a pattern already proven
elsewhere in this same subtree, not new design. This fix is the prefactor this ticket does
first, before the manifest relocation.

**Recommended approach:** the same mechanism as ticket 01 — move every `.seed/scripts/*.mjs` and
the two `.seed/ui/*.mjs` files from `MANIFEST.copy` to `MANIFEST.exclude`, and rename each
`seed:*` entry in `MANIFEST.consumerScripts` the way `test:scripts` already is, after first
landing the `repoRoot` fix above.

**Alternative considered:** fix `seed:ui`'s `repoRoot` bug as its own, separate, smaller ticket
ahead of this one. Rejected — the fix is a few lines and already fully specified by this
feature's spec, and only this ticket's relocation makes it load-bearing (nobody needs `seed:ui`'s
root-resolution fixed while it still only ever runs from a copy in the consumer's own tree), so
splitting it out would add a blocking edge with no independent value.

## Acceptance criteria

- [ ] `.seed/ui/generator.mjs` and `server.mjs` resolve `repoRoot` via `process.cwd()` (matching
      `.seed/scripts/lib/seed-git.mjs`'s pattern) instead of `join(__dirname, '..', '..')`;
      `server.mjs`'s `VENDOR_FILES` (`marked`/`prismjs`) still resolve correctly against the
      consumer's own installed `node_modules` afterward.
- [ ] Every `.seed/scripts/*.mjs` and `.seed/scripts/lib/*.mjs` file, plus
      `.seed/ui/generator.mjs` and `.seed/ui/server.mjs`, moves from `MANIFEST.copy` to
      `MANIFEST.exclude`, with a comment following ticket 01's precedent explaining they ship
      only via the installed package now; `manifest-coverage.test.mjs` still passes.
      `.seed/ui/public/*` (`app.js`, `logic.js`, `localStorage.js`, `style.css`, `index.html`)
      stay `copy`-tier — they're static assets served to a browser, not Node code, and have no
      `node_modules` resolution question.
- [ ] `MANIFEST.consumerScripts` renames every `seed:*` entry the same way it already renames
      `test:scripts:consumer` → `test:scripts`, so each consumer-facing `npm run seed:*` invokes
      `node node_modules/seedling/.seed/scripts/<name>.mjs`.
- [ ] A fresh `apply`/`applyFromSource` against a scratch consumer tree writes none of the
      relocated `.seed/scripts/`/`.seed/ui/generator.mjs`/`.seed/ui/server.mjs` paths.
- [ ] `npm run seed:ui` against a scratch consumer tree serves and writes that consumer's own
      `.seed/issues/` tickets and `data.json` — not seedling's own dogfooding tickets — verified
      by running it against a scratch consumer with its own sample tickets.
- [ ] `npm run seed:start`, `seed:close`, `seed:new-issue`, and the rest of the `seed:*` commands
      behave identically for a consumer after this change (mirroring ticket 01's User Story 12
      criterion), verified by the existing `.seed/scripts/lib/*.test.mjs` suites still passing
      when run via `test:scripts` from `node_modules/seedling`.

## Open Questions

- **Whether this follows ticket 01's manifest-tier precedent (reuse `MANIFEST.exclude` with an
  explanatory comment) once ticket 01's own open question on that point actually resolves, or
  whether a different tier gets introduced there instead.** Recommended default: match whatever
  ticket 01 settles on — most likely reusing `exclude`, per its own recommended default — so the
  manifest doesn't end up with two different conventions for the same "ships via node_modules,
  not apply" idea. Not a hard blocking edge (this ticket's own relocation doesn't depend on
  ticket 01's code), but worth resolving ticket 01 first so this one doesn't have to guess.

## Comments

Closed `wontfix` (2026-10-27). [ADR 0010](../../../../docs/adr/0010-seedling-writes-only-paths-it-owns.md) rejects running harness code from `node_modules/seedling`; the `seed-bundle` feature (`.seed/issues/seed-bundle/spec.md`) moves the code into the Seed bundle instead.
