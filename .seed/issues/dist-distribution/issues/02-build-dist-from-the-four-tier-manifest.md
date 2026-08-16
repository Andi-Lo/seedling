---
Title: Build dist/ from the four-tier manifest
Status: done
Blocked by: 01
---

## What to build

A `npm run build` command that assembles a `dist/` directory from the four-tier manifest in [spec.md](../spec.md) / [ADR 0001](../../../../docs/adr/0001-distribution-via-git-url-dependency.md): ship-as-is files copied verbatim, stub files present but emptied of seedling's own content, `package.json` reduced to a `scripts`/`devDependencies`-only fragment, and excluded files absent entirely. Implement as a pure `planBuild(manifest, sourceEntries)` function (no filesystem access) wrapped by an impure `buildDist({sourceDir, outDir})`, mirroring the `planSync`/`syncSkills` split in `scripts/lib/skills-sync.mjs`. `dist/` is gitignored and wired into `package.json`'s `prepare` script so it's rebuilt automatically whenever seedling is installed from its git URL.

## Acceptance criteria

- [ ] `npm run build` produces a `dist/` directory matching all four manifest tiers exactly (verified file-by-file against the manifest in spec.md)
- [ ] `planBuild` is tested directly with plain arrays/objects (no temp directories); `buildDist` is tested against real temp directories created with `mkdtempSync`, cleaned up in a `finally` block — same pattern as `scripts/lib/skills-sync.test.mjs`
- [ ] `dist/` is listed in `.gitignore` and is not committed
- [ ] `package.json`'s `prepare` script runs the build
- [ ] `npm run format`, `npm run lint`, and `npm run test:scripts` pass

## Blocked by

- 01 — Rename package to seedling
