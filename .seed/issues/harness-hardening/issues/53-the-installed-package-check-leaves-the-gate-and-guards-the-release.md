---
Title: The installed-package check leaves the gate and guards the release
Status: ready-for-agent
Blocked by: none
---

## What to build

`npm run test:scripts` takes 85–97 s, and the quality gate runs it at every `seed:close` and at the end of every edit turn. A single test accounts for 34 s of that: it copies the package into a directory with no `.git`, then runs the whole consumer suite there, which re-executes every Seed bundle and `scripts/lib` test the outer run just ran. It proves that the installed package passes its own tests without a `.git`. Nothing else proves that, and the repo has no CI.

That check leaves `test:scripts` and becomes its own script, `test:scripts:installed`. `npm run release` runs it before it creates the tag and refuses to tag when it fails. A refused release creates no tag, so the next run computes the same version. The consumer-suite file's static guards (every test is included, no maintainer-only test leaks in, `readsSeedlingDocs`) stay in `test:scripts`, since they are cheap.

Measured 2026-10-29 on `master` at `5557e26`: 87 s suite wall time, of which this test is 34 s.

## Acceptance criteria

- [ ] `npm run test:scripts` no longer runs the nested consumer-suite run, and its wall time drops by about 30 s.
- [ ] `npm run test:scripts:installed` copies the package to a directory without `.git`, runs the consumer suite there, and exits non-zero when it fails.
- [ ] `npm run release` runs the installed-package check before `createAnnotatedTag`; when the check fails, it exits non-zero and creates no tag.
- [ ] A test pins the order: a failing installed-package check leaves the tag list unchanged, and the next release computes the same version.
- [ ] The README's "Releasing" section and `docs/explainers/apply-ownership.md` name the check and where it runs.
- [ ] `npm run lint` and `npm run test:scripts` pass.
