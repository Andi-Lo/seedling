---
Title: Write one-time migration handover doc
Status: resolved
Blocked by: 01
---

Type: task (AFK)

## Question

Write a one-time, standalone migration doc at `docs/migration/scratch-to-seed.md` that an agent (in this repo or another `.scratch`-based repo) can follow to execute the rename decided in [Naming vocabulary for the .scratch rename](01-naming-vocabulary-for-the-scratch-rename.md): `.scratch/` → `.seed/`, `scratch:*` npm scripts → `seed:*`, script filenames, and prose mentions.

The doc should enumerate every touch point precisely enough to execute mechanically:

- `package.json` scripts block
- `.scratch/scripts/*.mjs` and `.scratch/scripts/lib/*.mjs` filenames and their internal require/import paths
- `.scratch/ui/*` references to `.scratch/`
- `.claude/settings.json` hook command paths
- Prose in `CLAUDE.md`, `docs/agents/issue-tracker.md`, and any other doc mentioning `.scratch`
- `.gitignore` or similar path references, if any

This is a one-time instruction set (per the map's Notes) — it does not ship inside `.seed/` itself, it lives at `docs/migration/` as a reusable artifact in git history.

## Answer

Written at [`docs/migration/scratch-to-seed.md`](../../../../docs/migration/scratch-to-seed.md).

Surveyed every "scratch" occurrence across the repo (`grep -ri scratch`, excluding `node_modules`/`.git`) and organized it into an 11-step checklist: directory move (`git mv .scratch .seed`), script file renames + their internal import paths, `package.json`, `.claude/settings.json` hook commands, `.claude/launch.json`, `eslint.config.js`, `.gitattributes`, prose in `CLAUDE.md`/`CONTEXT.md`/`README.md`/`docs/agents/issue-tracker.md`/`docs/agents/quality-gate-hooks.md`, and regeneration/verification commands.

One judgment call made explicit in the doc: the viewer tool's own branding ("scratch-ui" in `.claude/launch.json`'s config name, and console/page strings in `server.mjs`/`generator.mjs`/`index.html`) renames to "seed-ui" — but the **feature slug** `.scratch/issues/scratch-ui/` (the ticket directory _about_ building that viewer) stays `scratch-ui`, since feature slugs are tracker content, not tooling identity, and are out of scope per the map. This distinction wasn't explicit in the naming decision (ticket 01), so it's called out for [Execute the .scratch to .seed rename in this repo](03-execute-the-scratch-to-seed-rename-in-this-repo.md) to confirm before running it.

No `.gitignore` entries referenced `.scratch` — nothing to change there.
