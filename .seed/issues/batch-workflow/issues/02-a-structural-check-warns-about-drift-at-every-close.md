---
Title: A structural check warns about drift at every close
Status: done
Blocked by: none
---

## What to build

The structural check. Delivers user stories 22–26 and 57, as the spec's Implementation Decisions
"Structural check", "`document-architecture`", and "Manifest" describe them. Tested at seam 2, the
check's command line in scratch repositories.

Not in the spec: the check's configuration follows the comment-ratio configuration's shape, so
`seed-bundle` ticket 02 can move both into Consumer config the same way.

## Acceptance criteria

- [x] The check warns for each folder holding more files than its limit (default 7) among files the branch added since its merge-base, and for each new top-level folder.
- [x] Per-folder limits and exempt globs come from a `config`-class configuration file registered in the manifest.
- [x] `seed:close` runs the check and prints its warnings without refusing the close.
- [x] Tests cover a folder under the limit, over the limit, an override, an exemption, and a new top-level folder.
- [x] `document-architecture` produces a structural-conventions section that points at the configuration for the numbers.
- [x] `npm run lint` and `npm run test:scripts` pass.

## Built

- `.seed/scripts/seed-check-structure.mjs` — tracker CLI beside `seed-validate-issues.mjs`; the one new command, `npm run seed:check-structure`, registered in `consumerScripts`.
- `.seed/scripts/lib/seed-structure.mjs` — tracker library; holds the pure decision `structuralWarnings({ addedFiles, defaultBranchTopLevel, config })`, plus `checkBranchStructure(root)` (gathers the git facts) and `formatStructureReport`.
- `.seed/scripts/lib/seed-structure-config.mjs` — `config`-class, following `comment-ratio-config.mjs`'s shape (an exported constant under a "Yours" header): `defaultLimit` 7, `folderLimits` by exact folder path, `exempt` as `{ glob, reason }` entries. Ships exempting `.seed/issues/**`, since tickets accumulate in one folder by design. Added to the comment-ratio gate's exempt list like the other config-class `.mjs` files.
- `.seed/scripts/lib/seed-structure.test.mjs` — tracker library tests; seam 2, the command line against scratch repositories with a default and a feature branch.
- Entry point: `seed:close` prints the check's report after committing and never refuses on it (`seed-batch-ritual.test.mjs` pins the wiring).
- Seam: `defaultBranch(cwd)` in `.seed/scripts/lib/seed-git.mjs`, duplicated from `scripts/lib/reap.mjs` because `.seed/` ships as its own bundle.
- Placement decision: a folder's count is the files the branch added to it since its merge-base (committed, staged, or untracked), not the folder's total — the spec's "considers files added on the branch". Exempt globs also cover the new-top-level warning, so one exemption resolves either warning for an area.
- Placement decision: `seed:close` calls `checkBranchStructure` in-process rather than spawning the command, because the ritual suite runs close to its 30s per-file timeout and each extra process per close pushed it over under load.
- Skill: `document-architecture`'s template gains a Structural Conventions section that points at `seed-structure-config.mjs` for the numbers; naming `.seed/` makes the Skill harness-coupled, so its template's illustrative ADR link became a code span to pass the Skill contract's dead-path check.
