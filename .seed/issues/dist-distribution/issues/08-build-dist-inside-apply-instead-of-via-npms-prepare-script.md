---
Title: Build dist/ inside apply instead of via npm's prepare script
Status: done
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

- [x] `npx seedling apply` builds a fresh `dist/` (temp dir or in-memory) from `node_modules/seedling`'s own source tree at invocation time — no pre-built `dist/` is required to exist beforehand. Covered by an extension to `scripts/lib/dist-build.test.mjs`/`dist-apply.test.mjs`.
- [x] `package.json`'s `scripts` has no `preinstall`/`install`/`postinstall`/`prepare` entry that a consumer's install would trigger — structurally nothing left for a lifecycle-script gate to gate, not just "happens to not complain today."
- [x] `.npmignore`'s `/dist/`-preserving carve-out and its comment are removed.
- [x] README's install/update instructions no longer mention approving install scripts or running `rm -rf node_modules/seedling`.
- [x] `docs/adr/0003-build-dist-at-apply-time.md` exists and documents the change per the "What to build" section above.
- [x] End-to-end repro in a throwaway consumer project confirms the actual friction is gone:
  - `npm install --save-dev seedling@github:<you>/seedling#<new-tag>` (real install, not dry-run) completes with zero prompts, and `npm install-scripts ls` afterward doesn't mention seedling at all.
  - `npx seedling apply` completes successfully with zero prompts and produces the same output as today.
  - Bumping to a _second_ tag, then `npm install` + `npx seedling apply` again, requires no `rm -rf node_modules/seedling` and no approval step — matching the README's documented "bump → install → apply" flow exactly.
  - The template-bootstrap flow (`git clone` + local `npm install`, not as a dependency) still runs `scripts/build.mjs` fine via the unchanged maintainer-facing scripts.

## Comments

Implemented as designed, with one deliberate deviation from the "What to build" wording:
the maintainer-facing `prepare` script is **removed**, not kept — `prepare` is the exact
reserved name npm's dependency-lifecycle gate keys off of, so leaving it in this repo's
`package.json` (the same file that becomes `node_modules/seedling/package.json` for a
consumer) would keep gating every future install regardless of what `apply` does. There's
no way for one `package.json` field to behave differently for "my own top-level clone"
vs. "someone's dependency." `build` stays untouched; maintainers now run `npm run build`
manually for a local `dist/` to inspect — nothing else depends on it existing
automatically. See [ADR 0003](../../../../docs/adr/0003-build-dist-at-apply-time.md) for
the full rationale.

**End-to-end verification** (same local-only-tag approach as issue 05, for the same
reason — pushing a real tag to `github.com/Andi-Lo/seedling` is a visible,
effectively-irreversible action):

1. Committed this ticket's changes, tagged the commit `v0.0.0-e2e-verify-08` (local only,
   deleted after verification), created a scratch consumer project, and ran
   `npm install --save-dev "seedling@git+file://.../seedling#v0.0.0-e2e-verify-08"`.
   Result: completed in ~7s with **zero prompts** — only an expected
   `npm warn gitignore-fallback` (packing falls back to `.gitignore` with `.npmignore`
   gone, which is exactly the intended behavior now that `dist/` doesn't need to survive
   packing). `npm install-scripts ls` afterward: `No packages with unreviewed install
scripts.` — seedling doesn't appear at all. `node_modules/seedling/dist` confirmed
   absent (nothing pre-built it, nothing needs it to exist yet).
2. `npx seedling apply` from the scratch consumer root: completed with zero prompts,
   created every one of the 48 non-`package.json` dist files, and merged
   `package.json`'s `scripts`/`devDependencies`.
3. Bumped to a second local tag (`v0.0.0-e2e-verify-08b`, on a commit with a throwaway
   marker line) and edited the consumer's `package.json` dependency string directly (the
   same effect as `npm install --save-dev seedling@...#<newer-tag>`), then ran
   `npm install`. Result: zero prompts, seedling's resolution updated to the new tag, the
   marker line present in the freshly cloned `node_modules/seedling` — **no
   `rm -rf node_modules/seedling` needed**. Re-ran `npx seedling apply`: every
   seedling-owned file reported `updated` (not `skipped`), confirming the new content
   was correctly picked up.
4. Confirmed `npm run build` (the maintainer-facing script, unchanged) still builds
   `dist/` correctly for local inspection.

**Cleanup**: both local-only tags deleted, the marker commit reverted via
`git reset --hard` back to this ticket's implementation commit, scratch consumer
directory removed.
