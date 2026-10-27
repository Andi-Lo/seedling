---
Title: Maintainer-only tests leave the consumer suite by their name
Status: done
Blocked by: none
---

## What to build

The consumer suite runs every `scripts/lib` test file except those named in `SCRIPTS_LIB_EXCLUDES`. A test that checks only seedling's own repository (a presence, parity, coverage, or nudge test reading seedling's docs, README, or manifest) must be added to that list by hand, and nothing says so. During the batch-workflow Batch, `implement-batch-presence.test.mjs` failed in the consumer suite before it was added. `batch-review-presence.test.mjs` passed there only because the docs it reads happened to ship.

The manifest's `exclude` tier cannot supply the list: it excludes every test file from copying, including the ones consumers run.

Maintainer-only tests declare themselves by name instead. A `scripts/lib` test ending in `-presence`, `-parity`, `-coverage`, or `-nudge` stays out of the consumer suite without a list entry. The dist build and apply machinery keeps its explicit list. The consumer-suite test fails, with a message naming the convention, when an explicitly listed test also matches the convention, or when a test reads seedling's own docs without following it.

Found while working batch-workflow #03–#05; it predates that Batch. `seed-bundle` #07 deletes the consumer suite, but seed-bundle #01–#06 add tests before then.

## Acceptance criteria

- [x] A new `scripts/lib/*-presence.test.mjs` file stays out of the consumer suite without editing any list.
- [x] `SCRIPTS_LIB_EXCLUDES` holds only the tests that match no convention, and the consumer-suite test fails if a listed name matches one.
- [x] The comment on the exclusions names the convention, so the next test author finds it where the list is.
- [x] `npm run lint` and `npm run test:scripts` pass.

## Built

- Entry point: `isMaintainerOnlyByName(testFileName)` in `scripts/lib/consumer-test-suite.mjs`. A `scripts/lib` test ending in `-presence`, `-parity`, `-coverage`, or `-nudge` stays out of `consumerTestFiles` with no list entry. The comment above it names the convention where the list is.
- Entry point: `readsSeedlingDocs(testSource)`, same file. It is true when the test resolves the checkout from `import.meta` (`'..', '..'`) and names a repo-only doc as a path literal: `README.md`, `CLAUDE.md`, `CONTEXT.md`, `ARCHITECTURE.md`, `docs/`, `.seed/agents/`, `.seed/issues/` or `.claude/rules/`, quoted or as joined segments. Skill text under `skills/` ships, so it does not count.
- `SCRIPTS_LIB_EXCLUDES` shrinks to the dist, apply and release machinery, `skills-mirror`, and `consumer-test-suite` itself.
- Renamed `scripts/lib/harness-doc-links.test.mjs` to `harness-doc-links-coverage.test.mjs`, and `readme-scripts.test.mjs` to `readme-scripts-parity.test.mjs`. Both read seedling's own docs, so they now declare themselves by name. Their `MANIFEST.exclude` entries follow.
- Seam: `consumer-test-suite.test.mjs` gains four tests. Convention-named files in a scratch tree stay out of the suite; a listed name that matches the convention fails, naming it; a consumer-suite `scripts/lib` test that reads seedling's docs fails, naming the convention; and `readsSeedlingDocs` is checked against literal fixtures.
- Placement decision: the doc-reading rule covers only tests the consumer suite would run. The listed machinery tests (`dist-apply`, `dist-build`, `backfill-base`) name `CLAUDE.md` as manifest data, so a rule over the list would force renames the ticket does not ask for.
