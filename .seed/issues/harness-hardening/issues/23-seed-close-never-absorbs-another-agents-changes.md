---
Title: seed:close never absorbs another agent's changes
Status: ready-for-agent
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

Closing should never silently widen its own commit. Either stage only what
the closing ticket touched, or refuse and name the files it would have swept
so a human decides. Both are acceptable; pick one and say why in the commit.
Refusing is the safer default if the touched-path set can't be determined
reliably — a stopped close is recoverable, a mislabelled commit is not.

The single-editor path must stay exactly as fast and quiet as it is today.
This is the common case and it should not grow a prompt, a flag, or a new
step.

## Acceptance criteria

- [ ] Closing a ticket while an unrelated modified or untracked file sits in the tree produces a commit that does not contain that file, or exits non-zero naming it — never a commit that silently includes it
- [ ] With a clean tree holding only the ticket's own work, close behaves exactly as today: same commit contents, same message, same trailer, no extra prompt or flag
- [ ] The `--note-file` two-commit path keeps the same guarantee
- [ ] Tests cover a dirty concurrent file at close time, including the case where it is untracked rather than modified
