---
Title: seed:close never absorbs another agent's changes
Status: done
Blocked by: 22
---

## What to build

`seed:close` stages with `stageAll`, which is `git add -A -- .` plus a short
exclude list (`.seed/scripts/lib/seed-git.mjs`). It therefore commits
everything dirty in the worktree, not everything the closing ticket did. Under
the hand-run loop those are the same set. Under `/orchestrate`, or any time a
second process writes to the tree, they are not.

This attacks the one thing `docs/WORKFLOW.md` calls load-bearing: the
`Ticket:` trailer as "the only link between a commit and its reason". A
commit that absorbs unrelated work still carries a single trailer, so `git
log` now answers "why does this code exist" with a ticket that had nothing to
do with it. Nothing warns, and the damage is invisible until someone reads
the diff.

Observed twice on the `ride-day-waypoints` batch, both times avoided only by
hand-sequencing around it: a two-line contrast fix had to wait for a subagent
to commit before it could be applied, and a research note had to be written
outside the repo entirely, because either would otherwise have landed inside
an unrelated ticket's commit.

Closing should never silently widen its own commit. Refuse and name the files
it would have swept, so a human decides. Staging only what the closing
ticket touched was the other option on the table, but nothing in this repo
tracks which paths a session touched — no `PostToolUse` hook records
`Write`/`Edit` paths per session, and `.seed/.sessions.json` carries no file
list — so building it means new per-session file tracking, not just a
close-time check. Refuse is what the touched-path set can't be determined
reliably actually implies here, not just the fallback: a stopped close is
recoverable, a mislabelled commit is not.

`seed:close` has no way to tell "unrelated" from "mine" on its own — it sees
a dirty tree, not attribution. So the refuse condition is not "any dirty
file exists" (that would also fire on a lone session's own untracked
scratch file) but reuses ticket 22's live-foreign-claim check: refuse only
when `.seed/.sessions.json` shows a live foreign claim (a different
session's ticket, no `closedAt`) _and_ the tree has dirty paths outside the
always-excluded set (the closing ticket file, `INDEX.md`, the session
store, and the note file when `--note-file` is used). No foreign claim means
close behaves exactly as today, regardless of what else is dirty — that is
what keeps the single-editor path fast and quiet, and it's why this ticket
is blocked by 22 rather than growing its own detector.

The single-editor path must stay exactly as fast and quiet as it is today.
This is the common case and it should not grow a prompt, a flag, or a new
step.

## Acceptance criteria

- [x] Closing a ticket while a live foreign claim exists (per 22's detector) and an unrelated modified or untracked file sits in the tree exits non-zero naming that file — never a commit that silently includes it
- [x] With no live foreign claim, close behaves exactly as today regardless of other dirty files: same commit contents, same message, same trailer, no extra prompt or flag
- [x] With a live foreign claim but a tree holding only the closing ticket's own excluded paths (ticket file, `INDEX.md`, session store, note file), close proceeds exactly as today — a foreign claim alone must not refuse a close that isn't actually colliding
- [x] The `--note-file` two-commit path keeps the same guarantee, checked before either of its two `stageAll` calls
- [x] Tests cover: a live foreign claim with an unrelated dirty file (modified and untracked cases), a live foreign claim with no unrelated dirty file, and no foreign claim with an unrelated dirty file
