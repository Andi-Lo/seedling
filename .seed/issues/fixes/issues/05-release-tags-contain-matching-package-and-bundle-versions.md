---
Title: Release tags contain matching package and bundle versions
Status: done
Blocked by: none
---

## What to build

Make `npm run release` prepare matching versions in `package.json`, `package-lock.json` (including the root package entry), and `.claude/skills/seed/VERSION` before validating the installed package. Commit the prepared versions and tag that commit only after validation passes. Restore the version files when validation fails, including a thrown validation error.

Root cause: `scripts/lib/release-flow.mjs` computes a new tag from Git tags but never updates the package or bundle versions. The package/bundle parity test cannot detect a release whose versions both match an older release.

Use the existing `releaseRepo()` and release CLI seams in scratch Git repositories; confirm these seams before writing regression tests. Do not publish a release or push anything while verifying this fix.

## Acceptance criteria

- [x] A successful release tags a commit containing the computed version in the package, lockfile, and bundle stamp.
- [x] The installed-package check reads the prepared release versions.
- [x] Failed or thrown validation restores the original version files and leaves HEAD and tags unchanged; retry uses the same next version.
- [x] The release CLI regression tests pass without releasing this repository.
- [x] Release instructions describe version preparation, the release commit, and the manual push step.

## Built

- No new code files or public entry points. `scripts/lib/release-flow.mjs` prepares package, lockfile, and bundle versions, restores their exact contents on failed validation, and commits the versions before tagging.
- Existing seams: `releaseRepo()` and the release CLI, covered in `scripts/lib/release-flow.test.mjs` using temporary repositories cleaned in `finally`.
- `scripts/release.mjs` and README release instructions print a manual push for both master and the release tag.
- `.claude/skills/seed/VERSION` matches the repository's package version, `v5.1.1`.
- Verification: lint; script suite (938 passed, 1 skipped); installed-package suite (612 passed, 1 skipped). No real release tag or push.
