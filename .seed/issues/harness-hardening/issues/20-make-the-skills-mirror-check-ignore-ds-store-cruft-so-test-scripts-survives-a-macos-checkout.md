---
Title: Make the skills-mirror check ignore .DS_Store cruft so test:scripts survives a macOS checkout
Status: done
Blocked by: none
---

## What to build

`skills-mirror.test.mjs`'s "`.claude/skills/` is an exact, up-to-date mirror of `skills/`"
check fails on any macOS checkout whose Finder has touched `.claude/skills/`: a gitignored
`.DS_Store` lands there, and `diffSkillsMirror` — which walks the real directory via
`listFilesRecursive` — counts it as an `extra` file. That fails `npm run test:scripts`, and
so hard-blocks the `Stop` quality gate, for a stray file git already ignores.

The walker is the right place to fix it. `.DS_Store` is macOS Finder cruft that should never
be walked, copied, shipped, or mirrored by any consumer of `listFilesRecursive` — so add it
to `DEFAULT_WALK_EXCLUDES` in `scripts/lib/dist-build.mjs` alongside `node_modules`/`.git`/`dist`.
That fixes the mirror diff and, as a bonus, stops `.DS_Store` ever leaking into a consumer's
dist tree through `copyTree`.

This is a pre-existing robustness gap surfaced while verifying harness-hardening #19 (the
test-isolation flake fix); it is otherwise unrelated to that ticket.

## Acceptance criteria

- [x] `DEFAULT_WALK_EXCLUDES` in `scripts/lib/dist-build.mjs` skips `.DS_Store`
- [x] `diffSkillsMirror` reports no difference when a stray `.DS_Store` sits under either tree, at top level or nested — locked in by a test
- [x] `npm run test:scripts` passes with a `.DS_Store` present under `.claude/skills/`
