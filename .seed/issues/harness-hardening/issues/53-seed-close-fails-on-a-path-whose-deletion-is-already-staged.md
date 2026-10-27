---
Title: seed:close fails on a path whose deletion is already staged
Status: done
Blocked by: none
---

## What to build

`seed:close` aborts in its git step when the work includes a path whose deletion is already staged: a `git mv` rename's old path, a `git rm`, or a `git rm --cached` of a file later gitignored. `stagePaths` in `.seed/scripts/lib/seed-git.mjs` runs `git add -- <paths>` over every dirty path `planStagedPaths` returns. A staged deletion still shows as dirty in `git status --porcelain`, so it lands in that list. `git add` then rejects it: the path is in neither the index nor the worktree (`fatal: pathspec 'old.txt' did not match any files`), or it is gitignored. By then the ticket file already says `Status: done`, nothing is committed, and re-running is refused.

Found while closing harness-hardening #52, whose renames used `git mv`. The memory log's `git rm --cached` gotcha is the same defect.

`stagePaths` leaves a staged deletion alone: the index already holds the state the commit needs.

## Acceptance criteria

- [x] `seed:close` commits a ticket whose work includes a `git mv` rename, and the commit records the rename's deletion and addition.
- [x] `seed:close` commits a ticket whose work includes a `git rm --cached` of a file the repository then ignores.
- [x] The regression tests for both cases pass in the close-ritual suite.

## Built

- Entry point: `stagePaths` in `.seed/scripts/lib/seed-git.mjs` drops every path whose deletion is already staged (`git diff --cached --diff-filter=D`) before `git add`. The index already holds those deletions, so `seed:close` commits them as they are.
- Seam: the close ritual in a scratch repository. `seed-close-ritual.test.mjs` gains a `git mv` rename case and a `git rm --cached` + `.gitignore` case, beside the existing deleted-file test.
- Memory: the two repo-global gotchas that described the hand-commit workaround (`47f0ef0a`, `787772bc`) are tombstoned.
