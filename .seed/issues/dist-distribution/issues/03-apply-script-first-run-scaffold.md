---
Title: Apply script - first-run scaffold
Status: done
Blocked by: 02
---

## What to build

A `npx seedling apply` CLI command (via a `bin` entry in `package.json`) that, on its first run against a target repo, copies every file in `dist/` into that repo and writes a `.seedling-version` marker recording the applied git ref and a per-file checksum for everything it wrote. Implement as a pure `planApply(distFiles, targetState, classify)` function returning `{toCreate, toUpdate, skip, mergePackageJson}`, wrapped by an impure `applyDist({distDir, targetDir, dryRun})` — mirroring the `planSync`/`syncSkills` split in `scripts/lib/skills-sync.mjs`, including `dryRun` support. On a first run every `dist/` file is `missing` from the target, so this ticket only needs to exercise the `toCreate` path; the update-conflict paths (`toUpdate`/`skip`) land in the next ticket. See [spec.md](../spec.md) and [ADR 0001](../../../../docs/adr/0001-distribution-via-git-url-dependency.md).

## Acceptance criteria

- [ ] `npx seedling apply` run against an empty target directory creates every file from `dist/`
- [ ] `.seedling-version` is written recording the applied ref and a checksum per written file
- [ ] `planApply` is tested directly with plain arrays/objects and a fake `classify` callback; `applyDist` is tested against real temp directories with `mkdtempSync`, cleaned up in a `finally` block
- [ ] `dryRun: true` computes the plan without writing anything to the filesystem
- [ ] `npm run format`, `npm run lint`, and `npm run test:scripts` pass

## Blocked by

- 02 — Build dist/ from the four-tier manifest
