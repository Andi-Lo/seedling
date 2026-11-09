---
Title: seed.mjs close commits a rename or deletion that git mv or git rm already staged
Status: done
Blocked by: none
---

## What to build

`seed.mjs close` fails at its staging step when the ticket's work includes a `git mv` or `git rm`. `dirtyPaths` lists the staged deletion's path, which is a rename's old path or a removed file, and `stagePaths` passes it to `git add --`. That path is in neither the index nor the working tree, so git fails the whole call with `fatal: pathspec '<path>' did not match any files`. By then close has written the terminal Status, so a re-run is refused, and the agent has to commit and release the session binding by hand. Lesson 787772bc records the workaround, and `fixes/10` hit it with a `git mv` of an ADR.

`stagePaths` leaves out every path that is in neither the index nor the working tree. The index already holds that change, so the commit carries it all the same.

## Acceptance criteria

- [x] A close whose work renamed a tracked file with `git mv` commits the rename and exits 0.
- [x] A close whose work removed a tracked file with `git rm` commits the deletion and exits 0.
- [x] A file deleted from disk but not staged is still staged as a deletion, as the existing close-ritual test asserts.

## Built

- `stagePaths` in `tracker/git.mjs` passes `git add` only the paths that exist on disk or in the index; a deletion `git rm` or `git mv` already staged is left to the index.
- `close-ritual.integration.test.mjs` closes a ticket after a `git mv` and after a `git rm`, and asserts the commit carries both sides of the rename and the deletion.
- The memory log retracts lesson 787772bc, whose workaround this fix makes obsolete.
