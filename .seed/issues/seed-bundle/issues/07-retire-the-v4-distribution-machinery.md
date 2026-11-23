---
Title: Retire the v4 distribution machinery
Status: done
Blocked by: #06
---

## What to build

With `sync` and `migrate` in place, the v4 distribution machinery goes: the dist build and apply,
the manifest and its ownership classes, the base store, conflict handling, collision detection,
`backfill-base`, the force and interactive resolvers, `migrate-claude-md`, Ownership headers and
their parity tests, the `template` branch tooling (`release:template-branch`), and the `apply`,
`diff`, and `backfill-base` commands of the `bin/` entry. Tests that only guard that machinery go
with it.

Seedling's README describes v5's way in: `sync` for new and existing projects, `migrate` for a v4
consumer, and releasing as tagging a commit whose bundle is current. The release script stops
building or checking a `dist/`.

## Acceptance criteria

- [x] None of the listed modules, commands, scripts, or their tests remain, and nothing imports them.
- [x] The `bin/` entry exposes `sync` and `migrate` only.
- [x] `migrate`'s tests still pass against their committed v4 fixture.
- [x] Seedling's README covers installing with `sync`, migrating with `migrate`, and releasing, and no longer mentions `apply`, `dist/`, ownership classes, or the `template` branch.
- [x] `npm run release` tags a release without building `dist/`.
- [x] `npm run lint` and `npm run test:scripts` pass.

## Built

- Deleted `bin/apply.mjs`; `scripts/build.mjs`, `scripts/release-template-branch.mjs`; `scripts/lib/` `dist-apply`, `dist-build`, `dist-manifest`, `backfill-base`, `force-resolver`, `interactive-resolver`, `unified-diff`, `migrate-claude-md`, each with its test; the parity tests `manifest-coverage`, `manifest-doc-parity`, `ownership-header-parity`, `memory-state-stub-parity`, `readme-heading-parity`; `docs/explainers/apply-ownership.md`; the `build` npm script and `/dist/` ignores.
- Also retired the v4 consumer suite, which ran only from a `node_modules/seedling` install: `scripts/run-consumer-tests.mjs`, `scripts/test-installed.mjs`, `scripts/lib/consumer-test-suite.mjs`, `scripts/lib/installed-package-check.mjs`, and the `test:scripts:own`, `test:scripts:installed`, `test:scripts:consumer` npm scripts. `releaseRepo` (`scripts/lib/release-flow.mjs`) bumps, commits and tags with no validation step; `scripts/release.mjs` calls it synchronously.
- `bin/seedling.mjs` dispatches `sync` and `migrate` and prints usage for anything else.
- Ownership headers removed from `eslint.config.js` and the maintainer scripts under `scripts/`; the `HARNESS_IGNORES` placeholder left `eslint.config.js`.
- `comment-ratio.test.mjs` reads `force-resolver.mjs` and `dist-manifest.mjs` from commit `f97cf18`, as the essay case reads `78e382f`.
- `executor.integration.test.mjs`'s Stop-timeout check resolves the repository root and matches the v5 `seed.mjs hook Stop` entry; it had resolved `.claude/skills/seed/` and skipped on every run.
- Docs: README (release, script table), ARCHITECTURE (Transition note removed, a `scripts/` row under Maintainer-only), CONTEXT (v4 ownership terms removed; Harness doc, Project doc, Removed, Orphaned kept), `docs/memory.md` (a consumer starts `inactive` because `sync` writes no memory state).
- Lesson e8a82ac8 wrong: `dist-manifest.mjs` and `manifest-coverage.test.mjs` no longer exist, so a new file under `scripts/` or `bin/` needs no manifest entry.
