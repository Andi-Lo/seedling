# Build dist/ inside apply, not via npm's prepare script

**Superseded for v5 (2026-10-27)** by [ADR 0010](0010-seedling-writes-only-paths-it-owns.md):
v5 has no `dist/` and no `apply`. The guarantee this ADR bought still holds — the v5 bundle is
committed in each tag, so a git install runs no lifecycle script.

[ADR 0001](0001-distribution-via-git-url-dependency.md) had `npm install` trigger seedling's `prepare` lifecycle script to build `dist/` inside `node_modules/seedling`, before the consumer ran `npx seedling apply`. This ADR supersedes that part of 0001: `apply` now builds `dist/` itself, on the spot, from the source tree already sitting in `node_modules/seedling` — reusing `buildDist`/`MANIFEST` directly, no lifecycle script involved.

## What was tried before

`prepare` is a reserved npm lifecycle name: npm (and pnpm) treat any dependency — including a git-URL dependency like seedling — that defines `preinstall`/`install`/`postinstall`/`prepare` as a package whose scripts must be trusted before they're allowed to run, gated behind an install-script allowlist (`npm install-scripts`, pnpm's equivalent, or org-level policies like the one hit during [issue 05](../../.seed/issues/dist-distribution/issues/05-end-to-end-git-url-install-verification.md)'s verification). Every seedling version bump re-triggers that gate for the new resolution, and approving it after the fact isn't even enough on its own — npm only re-links packages whose resolution changed, so a package already sitting in `node_modules` with a blocked `prepare` script doesn't get it retroactively run. The documented recovery was approve, then `rm -rf node_modules/seedling`, then reinstall — on every single release.

## Why that caused recurring friction

The gate isn't a one-time cost. It re-fires for every new tag a consumer installs, forever, because the trust decision is keyed to the specific resolved dependency, not to "seedling" as a concept. There's no way to pre-approve it once and have it stay approved across version bumps. As long as `node_modules/seedling`'s `package.json` contains any lifecycle-script entry, this friction is structural, not incidental.

## The new approach

`bin/seedling.mjs apply` calls a new `applyFromSource({ packageRoot, targetDir, ref })` (in [scripts/lib/dist-apply.mjs](../../scripts/lib/dist-apply.mjs)): it builds `dist/` into a scratch temp directory via the existing `buildDist`/`MANIFEST` (no third-party deps needed), applies it exactly as before, then deletes the temp dir. No pre-built `dist/` needs to exist on disk before `apply` runs.

Consequences:

- `package.json`'s `scripts` has no `preinstall`/`install`/`postinstall`/`prepare` entry that a consumer's install would trigger. `npm install`/`npm install --save-dev seedling@github:<owner>/seedling#<tag>` just clones the source tree — there's structurally nothing left for an install-script allowlist to gate, this release or any future one.
- `.npmignore` is removed entirely. Its only purpose was keeping `/dist/` visible to npm's git-dependency packing step (which otherwise falls back to `.gitignore`, stripping `/dist/`) so a `prepare`-built `dist/` would survive being packed into the consumer's `node_modules`. Since `dist/` is never built until `apply` runs — and never needs to be packed or shipped at all — there's nothing left to preserve; falling back to `.gitignore` (which already excludes `/dist/`) is exactly the right behavior now.
- The approve-then-`rm -rf node_modules/seedling`-then-reinstall dance is gone from the README's install/update instructions — there's no lifecycle script for a fresh `npm install` to skip in the first place.
- `scripts/build.mjs` and the maintainer-facing `build` npm script are unchanged — they still exist for seedling's own local dev workflow (inspecting `dist/` locally, `npm run release:template-branch`). The maintainer-only `prepare` script is dropped rather than kept: it served no purpose other than auto-running `build` on `npm install`, and since `prepare` is the exact reserved name npm's dependency-lifecycle gate keys off of, keeping it in this same `package.json` would keep gating every consumer install regardless of what `apply` does — there's no way to have one `package.json` field behave differently for "this is my own top-level clone" versus "this is someone's dependency." Maintainers now run `npm run build` manually when they want a local `dist/` to inspect; nothing in the test suite or release scripts depends on it existing automatically (`dist-build.test.mjs`, `dist-apply.test.mjs`, and `release:template-branch` all build their own fresh copy on demand).
- The GitHub "Use this template" bootstrap flow (`template` branch, cloned via `git clone` + local `npm install`, not as a dependency) is unaffected either way: that branch's `package.json` never carried `build`/`prepare` in the first place (they're outside `MANIFEST.consumerScripts`), so it never depended on this lifecycle script.

## Consequences

- Every future seedling release is friction-free to install as a dependency: no approval step, no `rm -rf node_modules/seedling`, on the very first bump and every one after.
- `apply` does slightly more work per invocation (a fresh `buildDist` into a temp dir instead of reading a pre-built `dist/`), but this is a local, fast, dependency-free operation — not a meaningful cost against the friction it removes.
- Maintainers working directly in the seedling repo no longer get `dist/` built automatically by `npm install`; run `npm run build` when you want to inspect it.
