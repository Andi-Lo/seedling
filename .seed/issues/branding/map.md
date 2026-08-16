## Destination

Rename `.scratch/` and its tooling to a Seedling-themed name (`.seed/`, `seed:*` npm scripts), executed in this repo, backed by a one-time migration doc under `docs/migration/` that could be reused/adapted for other `.scratch`-based repos later.

## Notes

- This effort overrides wayfinder's "plan, don't do" default: the map's destination includes the actual rename being executed in this repo, not just the naming decision. The last ticket is execution, and it IS the deliverable.
- Consult `docs/agents/issue-tracker.md` ("Wayfinding operations") for how map/tickets/blocking are expressed in this repo's local-markdown tracker.
- `CONTEXT.md` already canonicalizes `Feature`/`Issue` as domain terms — those stay untouched, see Out of scope.
- Chartered from ticket 04-tracker-branding.md (scratch-ui effort) — the original loose idea (mascot, plant/drone persona) that seeded this map.

## Decisions so far

- [Naming vocabulary for the .scratch rename](issues/01-naming-vocabulary-for-the-scratch-rename.md) — `.scratch/` → `.seed/`, `scratch:*` npm scripts → `seed:*` (verbs like `new-issue`/`validate`/`index`/`ui` unchanged); only the outer tooling layer renames — `Feature`/`Issue` domain terms, mascot, and brand voice are all out of scope.
- [Write one-time migration handover doc](issues/02-write-one-time-migration-handover-doc.md) — checklist written to [`docs/migration/scratch-to-seed.md`](../../../docs/migration/scratch-to-seed.md); also settled that the viewer tool's own branding ("scratch-ui" strings) becomes "seed-ui" while the unrelated `scratch-ui` _feature slug_ stays as-is.
- [Execute the .scratch to .seed rename in this repo](issues/03-execute-the-scratch-to-seed-rename-in-this-repo.md) — done. `.scratch/` → `.seed/` throughout (directory, scripts, npm commands, hook paths, docs); all gates green (lint, 70/70 tests, frontmatter validation). Destination reached.

## Not yet specified

(none — the frontier was fully grilled before charting; all three tickets are resolved and the destination is reached)

## Out of scope

- Mascot/visual identity (plant Seedling + drone sidekick, origami art style) — the original ticket proposed this, but it was explicitly deferred during grilling; would be its own future effort, not a resumption of this one.
- Brand voice/tone changes to docs, README, or error-message copy — no persona to write for without the mascot.
- Renaming the `Feature`/`Issue` domain terms in `CONTEXT.md` — freshly canonicalized, code load-bearing (`data.json`'s `feature` field, `scratch-tracker.mjs`), much bigger blast radius than the outer rename.
