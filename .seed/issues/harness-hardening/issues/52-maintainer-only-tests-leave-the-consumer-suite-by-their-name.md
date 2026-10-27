---
Title: Maintainer-only tests leave the consumer suite by their name
Status: ready-for-agent
Blocked by: none
---

## What to build

The consumer suite runs every `scripts/lib` test file except those named in `SCRIPTS_LIB_EXCLUDES`. A test that checks only seedling's own repository (a presence, parity, coverage, or nudge test reading seedling's docs, README, or manifest) must be added to that list by hand, and nothing says so. During the batch-workflow Batch, `implement-batch-presence.test.mjs` failed in the consumer suite before it was added. `batch-review-presence.test.mjs` passed there only because the docs it reads happened to ship.

The manifest's `exclude` tier cannot supply the list: it excludes every test file from copying, including the ones consumers run.

Maintainer-only tests declare themselves by name instead. A `scripts/lib` test ending in `-presence`, `-parity`, `-coverage`, or `-nudge` stays out of the consumer suite without a list entry. The dist build and apply machinery keeps its explicit list. The consumer-suite test fails, with a message naming the convention, when an explicitly listed test also matches the convention, or when a test reads seedling's own docs without following it.

Found while working batch-workflow #03–#05; it predates that Batch. `seed-bundle` #07 deletes the consumer suite, but seed-bundle #01–#06 add tests before then.

## Acceptance criteria

- [ ] A new `scripts/lib/*-presence.test.mjs` file stays out of the consumer suite without editing any list.
- [ ] `SCRIPTS_LIB_EXCLUDES` holds only the tests that match no convention, and the consumer-suite test fails if a listed name matches one.
- [ ] The comment on the exclusions names the convention, so the next test author finds it where the list is.
- [ ] `npm run lint` and `npm run test:scripts` pass.
