---
Title: v6 ships as beta tags and is trialled in drafty before a stable tag
Status: ready-for-agent
Blocked by: #01, #02, #03, #04, #05, #06, #07, #08, #09, and v5 released (seed-bundle)
---

## What to build

The lean pipeline changes the workflow enough that it needs a trial in a real project before a
stable `v6.0.0`. Seedling installs from git tags, not the npm registry, so a beta is a pre-release
tag a consumer pins: `seedling@github:Andi-Lo/seedling#v6.0.0-beta.1`. `latestVersion` in
`scripts/lib/release.mjs` already ignores such tags, so stable releases keep computing from the
highest `vX.Y.Z`.

**Release tooling.** `npm run release` gains a pre-release form: `premajor <id>` tags the next
major as `-<id>.1` (from `v5.x.y`, `v6.0.0-beta.1`), and `prerelease` increments the counter of the
highest pre-release tag (`beta.2`). The stable bump types are unchanged and still skip pre-release
tags.

**The trial.** drafty, on its own branch, pins the beta tag and works through v6: spec-lane Batches
and fast-lane `/iterate` loops. Each Batch records the D10 numbers (time, tokens, blocking findings
that held, bugs after merge), compared against drafty's earlier v4/v5 Batches. Every problem the
trial finds is filed as a lean-pipeline ticket, fixed, and shipped as the next beta.

**Rollback.** v6 writes tracker data v5 never did (title-only tickets, specs edited during a
Batch). Re-pinning drafty to its v5 tag must leave `.seed/issues/` usable, or the incompatibility
is documented in the README before the stable tag.

## Acceptance criteria

- [ ] `npm run release -- premajor beta "<message>"` creates `v6.0.0-beta.1` when the highest stable tag is `v5.x.y`; `npm run release -- prerelease "<message>"` then creates `v6.0.0-beta.2`.
- [ ] `npm run release -- patch "<message>"` with pre-release tags present computes from the highest stable tag; a test pins it.
- [ ] The README's Releasing section shows how to tag a beta and how a consumer pins one.
- [ ] drafty runs at least two spec-lane Batches and one fast-lane loop on a beta tag, with D10's numbers recorded for each beside its earlier Batches.
- [ ] After re-pinning drafty to its v5 tag, `seed:validate` passes and `seed:close` closes a ticket created under v6, or the README documents why not.
- [ ] No ticket the trial filed is left open in a blocking status when `v6.0.0` is tagged.
- [ ] `npm run lint` and `npm run test:scripts` pass.
