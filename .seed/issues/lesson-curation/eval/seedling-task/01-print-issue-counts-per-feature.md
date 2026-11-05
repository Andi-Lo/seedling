---
Title: Print Issue counts per feature
Status: ready-for-agent
Blocked by: none
---

## What to build

The whole spec: the counting module, its test, and the CLI that prints one line per feature.

## Acceptance criteria

- [ ] `scripts/lib/issue-counts.mjs` exports `countIssues(issues)`, returning `{ feature, open, closed }` rows sorted by feature name.
- [ ] A status counts as closed when it is `done`, `resolved`, `wontfix`, or `superseded`, and as open otherwise.
- [ ] `scripts/issue-counts.mjs` reads every Issue under `.seed/issues/` with the tracker's frontmatter parser and prints `<feature>: <open> open, <closed> closed` per row.
- [ ] `scripts/lib/issue-counts.test.mjs` covers the sorting and both status classes.
- [ ] Running `node scripts/issue-counts.mjs` in this repository prints a row for `lesson-curation`.
