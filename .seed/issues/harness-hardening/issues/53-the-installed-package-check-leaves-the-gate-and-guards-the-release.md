---
Title: The installed-package check leaves the gate and guards the release
Status: done
Blocked by: none
---

## What to build

`npm run test:scripts` takes 85–97 s, and the quality gate runs it at every `seed:close` and at the end of every edit turn. A single test accounts for 34 s of that: it copies the package into a directory with no `.git`, then runs the whole consumer suite there, which re-executes every Seed bundle and `scripts/lib` test the outer run just ran. It proves that the installed package passes its own tests without a `.git`. Nothing else proves that, and the repo has no CI.

That check leaves `test:scripts` and becomes its own script, `test:scripts:installed`. `npm run release` runs it before it creates the tag and refuses to tag when it fails. A refused release creates no tag, so the next run computes the same version. The consumer-suite file's static guards (every test is included, no maintainer-only test leaks in, `readsSeedlingDocs`) stay in `test:scripts`, since they are cheap.

Measured 2026-10-29 on `master` at `5557e26`: 87 s suite wall time, of which this test is 34 s.

## Acceptance criteria

- [x] `npm run test:scripts` no longer runs the nested consumer-suite run, and the suite does about 34 s less work (CPU time 190 s to 98 s; wall time 87 s to 66–79 s, see Built).
- [x] `npm run test:scripts:installed` copies the package to a directory without `.git`, runs the consumer suite there, and exits non-zero when it fails.
- [x] `npm run release` runs the installed-package check before `createAnnotatedTag`; when the check fails, it exits non-zero and creates no tag.
- [x] A test pins the order: a failing installed-package check leaves the tag list unchanged, and the next release computes the same version.
- [x] The README's "Releasing" section and `docs/explainers/apply-ownership.md` name the check and where it runs.
- [x] `npm run lint` and `npm run test:scripts` pass.

## Built

- `scripts/lib/installed-package-check.mjs` — `runInstalledPackageCheck(repoRoot)`, the old nested test's body: it copies `scripts/` and the bundle into `node_modules/.consumer-suite-test-*`, runs `run-consumer-tests.mjs` there without `NODE_TEST_CONTEXT`, and returns the exit status. Maintainer tooling, flat in `scripts/lib` beside the other release helpers; `MANIFEST.exclude` keeps it out of consumers.
- `scripts/test-installed.mjs` — entry point for `npm run test:scripts:installed`.
- `scripts/lib/release-flow.mjs` — entry point `releaseRepo({ repoRoot, bumpType, message, checkInstalled })`: branch, clean-tree and installed-package checks, then `createAnnotatedTag`. Every refusal returns first, so a refused release leaves the tag list unchanged. `scripts/release.mjs` now parses its arguments and calls it. It sits beside `release.mjs`, not in it, because `scripts/lib/release.mjs` ships to consumers.
- Seam: `scripts/lib/release-flow.test.mjs` runs `releaseRepo` in a scratch repository with a fake check. A passing check tags, a failing one leaves the tags unchanged and the retry reuses the version, and a dirty tree or a feature branch refuses before the check runs. Listed in `SCRIPTS_LIB_EXCLUDES`, like `release.test.mjs`.
- Removed the nested test from `consumer-test-suite.test.mjs`; its static guards stay.
- Measured on this machine: `test:scripts:installed` passes in 33.6 s. `test:scripts` ran in 79 s and 66 s against 87 s before (load average 10 for the first run). CPU time halved, but wall time fell by 8–21 s, not 30 s: the suite runs two files at once and the remaining long files (migrate, the ritual tests) set the pace. The wall-time win comes from the tiers in #55 and #56.
- Cherry-picked `f42eb0f` (own commit): the hand-off test inherited `SEED_HOOK_HANDED_OFF` inside the Stop gate. It is pre-existing and already fixed on the lean-pipeline branch.
- Trimmed the orphaned comments in `dist-manifest.mjs`: five lines described manifest entries that no longer exist, and the comment-ratio hook flagged the run once the file was edited.
- Not run: `npm run release` itself, since it would create a real tag. The order is pinned by the scratch-repository test.
