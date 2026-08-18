---
Title: Build dist/ inside apply instead of via npm's prepare script
Status: ready-for-agent
Blocked by: none
---

## What to build

`bin/seedling.mjs apply` builds `dist/` itself, on the spot, from the source tree that's already sitting in `node_modules/seedling` — reusing the existing `buildDist`/`MANIFEST` logic from `scripts/lib/dist-build.mjs`/`dist-manifest.mjs` (no third-party deps needed) — instead of relying on npm's `prepare` lifecycle script having already produced it.

This means a consumer's `npm install`/`npm install --save-dev seedling@...#<tag>` never executes any lifecycle script for seedling, so npm's `allowScripts` trust gate (and pnpm's equivalent) never fires for it, on any version. That eliminates the approve-then-`rm -rf node_modules/seedling`-then-reinstall dance currently needed on every single version bump — not just for this release, but for every future one, since there's structurally nothing left to gate.

Concretely:

- Remove `prepare` from the consumer-facing script set; `apply` calls `buildDist` directly against `packageRoot` into a temp dir before copying, so no pre-built `dist/` needs to exist on disk beforehand.
- Drop `.npmignore`'s `/dist/`-preserving carve-out and its explanatory comment — `dist/` is never packed/shipped anymore, so there's nothing to strip (this is the same root cause behind the earlier "dist/ being stripped from git-dependency installs" fix — removing the need for dist/ to survive packing at all removes that whole failure class).
- Update README's "Adding seedling to an existing project" and "Updating later" sections to drop the approve/`rm -rf` caveat, since it's no longer necessary.
- Write `docs/adr/0003-build-dist-at-apply-time.md`, superseding the relevant part of ADR 0001: what was tried before (prepare-built dist/), why it caused recurring per-version friction under lifecycle-script allowlists, and the new build-at-apply-time approach.
- `scripts/build.mjs`/the maintainer-facing `build`/`prepare` npm scripts stay as-is for seedling's own local dev workflow — only the consumer-facing dependency path changes.

## Acceptance criteria

- [ ] `npx seedling apply` builds a fresh `dist/` (temp dir or in-memory) from `node_modules/seedling`'s own source tree at invocation time — no pre-built `dist/` is required to exist beforehand. Covered by an extension to `scripts/lib/dist-build.test.mjs`/`dist-apply.test.mjs`.
- [ ] `package.json`'s `scripts` has no `preinstall`/`install`/`postinstall`/`prepare` entry that a consumer's install would trigger — structurally nothing left for a lifecycle-script gate to gate, not just "happens to not complain today."
- [ ] `.npmignore`'s `/dist/`-preserving carve-out and its comment are removed.
- [ ] README's install/update instructions no longer mention approving install scripts or running `rm -rf node_modules/seedling`.
- [ ] `docs/adr/0003-build-dist-at-apply-time.md` exists and documents the change per the "What to build" section above.
- [ ] End-to-end repro in a throwaway consumer project confirms the actual friction is gone:
  - `npm install --save-dev seedling@github:<you>/seedling#<new-tag>` (real install, not dry-run) completes with zero prompts, and `npm install-scripts ls` afterward doesn't mention seedling at all.
  - `npx seedling apply` completes successfully with zero prompts and produces the same output as today.
  - Bumping to a _second_ tag, then `npm install` + `npx seedling apply` again, requires no `rm -rf node_modules/seedling` and no approval step — matching the README's documented "bump → install → apply" flow exactly.
  - The template-bootstrap flow (`git clone` + local `npm install`, not as a dependency) still runs `scripts/build.mjs` fine via the unchanged maintainer-facing scripts.
