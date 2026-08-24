---
Title: Fix manifest coverage reporting stub-tier and generated files
Status: done
Blocked by: none
---

## What to build

`manifest-coverage.test.mjs`, added by ticket 02 to close the manifest's omission footgun, fails in any checkout where `npm run seed:ui` has ever run. It reports `.seed/ui/public/data.json` as unaccounted for, and that file is accounted for — it is in the manifest's `stub` tier.

Two faults compound:

- The check consults only `copy` and `exclude`. `stub` and `directories` are shipping tiers too, so a path covered by either reads as missing.
- It enumerates by walking the filesystem, which sees gitignored build products. `data.json` is generated and ignored, so the test's result depends on whether a developer has run an unrelated command — passing in a fresh worktree, failing in a checkout that has served the tracker UI once.

The second is the worse one: a gate whose verdict depends on local state teaches people to distrust it, and it took a red `Stop` gate on the default branch to surface.

Enumerate tracked files instead of walking, since a generated artifact is never a manifest candidate, and count every tier as coverage. The accounting is worth extracting from the test so it can be exercised against synthetic manifests rather than only against this repo's own tree.

## Acceptance criteria

- [x] Files covered by the `stub` and `directories` tiers are not reported as unaccounted
- [x] The check ignores generated and gitignored files, so its verdict does not depend on which commands have been run locally
- [x] The accounting logic is exercised by unit tests against synthetic manifests, not only against this repo
- [x] `npm run test:scripts` passes in a checkout where `.seed/ui/public/data.json` exists
- [x] `npm run format` and `npm run lint` pass

## Comments

Verified both directions against the failing condition: with `data.json` present, the pre-fix test reports it unaccounted and the current one passes.
