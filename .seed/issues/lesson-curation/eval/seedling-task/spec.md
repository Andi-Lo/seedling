---
State: effort
---

## Problem Statement

A maintainer planning the next Batch cannot see how much work each feature still holds. `INDEX.md` lists every Issue one by one, so judging which feature is nearly done means scrolling and counting by hand.

## Solution

A maintainer-only script prints one line per feature with its open and closed Issue counts.

## User Stories

1. As a maintainer, I want one line per feature with its open and closed counts, so that I see at a glance which features are nearly done.
2. As a maintainer, I want the features sorted by name, so that two runs are easy to compare.
3. As a maintainer, I want the counting tested without the filesystem, so that its rules are checked fast.

## Implementation Decisions

- `scripts/issue-counts.mjs` is the CLI: it reads every `.seed/issues/*/issues/*.md`, takes each Issue's `Status:` with the tracker's frontmatter parser in `.claude/skills/seed/scripts/tracker/tracker.mjs`, and prints the rows.
- `scripts/lib/issue-counts.mjs` holds the pure counting: `countIssues(issues)` takes `{ feature, status }` records and returns `{ feature, open, closed }` rows sorted by feature name.
- A status is closed when it is one of the tracker's terminal statuses (`done`, `resolved`, `wontfix`, `superseded`) and open otherwise.
- Each row prints as `<feature>: <open> open, <closed> closed`.

## Testing Decisions

- `scripts/lib/issue-counts.test.mjs` tests `countIssues` through its return value, beside the module, as the other `scripts/lib` tests sit.

## Out of Scope

- Counting by every status separately.
- An npm script for it.
