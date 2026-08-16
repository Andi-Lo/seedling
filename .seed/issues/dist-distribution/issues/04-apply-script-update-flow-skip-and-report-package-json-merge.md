---
Title: Apply script - update flow (skip-and-report + package.json merge)
Status: done
Blocked by: 03
---

## What to build

Extend `apply` to handle re-runs against a repo that already has a `.seedling-version` marker from a prior apply. `classify(path)` reports each target file as `missing` (create), `matchesLastApplied` (safe to update), or `locallyEdited` (checksum diverges from what was recorded at last apply — skip, never overwrite). Locally-edited files are listed in a final report so the consumer knows what to review manually. `package.json` is handled by a dedicated merge step, separate from the general file plan: only the `scripts` and `devDependencies` keys that `dist/`'s `package.json` fragment defines are added/updated; every other key (`name`, `private`, the consumer's own `dependencies`, any script/dep key seedling doesn't own) is left untouched. See [spec.md](../spec.md) and [ADR 0001](../../../../docs/adr/0001-distribution-via-git-url-dependency.md).

## Acceptance criteria

- [ ] A target file unchanged since last apply is updated when `dist/`'s copy differs
- [ ] A target file edited locally (checksum mismatch) is left untouched and appears in the skip report
- [ ] `.seedling-version` is updated after a successful apply run, reflecting the new ref and refreshed checksums for every file actually written
- [ ] `package.json` merge adds/updates only seedling-owned `scripts`/`devDependencies` keys; a consumer-added script and the consumer's own `dependencies` survive an apply run unchanged
- [ ] Tests cover: missing → create, matches-last-applied → update, locally-edited → skip-and-report, and the four package.json merge cases (seedling key added, seedling key updated, consumer key untouched, consumer dependencies untouched)
- [ ] `npm run format`, `npm run lint`, and `npm run test:scripts` pass

## Blocked by

- 03 — Apply script - first-run scaffold
