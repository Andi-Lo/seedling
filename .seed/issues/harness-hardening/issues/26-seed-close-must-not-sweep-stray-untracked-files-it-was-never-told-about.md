---
Title: seed:close must not sweep stray untracked files it was never told about
Status: done
Blocked by: none
---

## What to build

`seed:close` stages with `stageAll` (`git add -A -- .` plus a short exclude
list in `.seed/scripts/lib/seed-git.mjs`), so any stray untracked file
sitting in the tree at close time lands in the ticket's commit. Observed on
both sides of the fence:

- This repo: commit `93d7c31` removes a Chromium crashpad `debug.log` that
  ticket 15's close swept in via `git add -A`.
- The velato consumer: the same `debug.log` appeared repeatedly under
  `.seed/issues/<slug>/issues/`, deleted three times in one session, each
  time at risk of landing in a ticket commit.

Ticket 23's `planCloseGuard` / `foreignClaimRefusal` does not cover this:
that guard only fires when _another session holds a live claim_. A stray
untracked file with no claim in play — crash dumps, editor droppings,
`nul`/`debug.log` artifacts — is still swept silently.

The open design question, named rather than answered here: should
`seed:close` ever stage untracked files it was not told about? Options on
the table:

- Refuse-and-name (mirroring ticket 23's shape) when untracked files
  outside the always-excluded set (ticket file, `INDEX.md`, session store,
  note file) would enter the commit.
- Stage tracked modifications plus the known close set only, leaving other
  untracked files behind — changes close semantics for legitimate new
  files a ticket creates, so it needs care: a ticket's own new source
  files are the common case and must keep working without a new flag.
- A denylist of known cruft patterns (`debug.log`, crashpad dirs) — cheap
  but treats the instance, not the behaviour.

A `.gitignore` line for `debug.log` is the cheap consumer-side patch and
worth shipping regardless, but the sweep is the actual behaviour to fix.
Whatever the resolution, the single-editor happy path (ticket's own files
committed with no prompt, no flag) must stay exactly as fast and quiet as
today — same constraint ticket 23 operated under.

**Resolved (with the maintainer): the denylist, as refuse-and-name.** Full
attribution — "did this session create this file?" — needs per-session
touched-path tracking, whose own holes (Bash-created files, closes run
outside Claude Code) would leave legitimate work uncommitted; that trade
deserves a grill round if the denylist ever proves insufficient. The
denylist covers every observed instance, cannot disturb the happy path,
and reaches existing consumers through `apply`'s script updates — which a
`.gitignore` entry does not, since a locally-edited `.gitignore` is
skipped. `cruftPaths` in `.seed/scripts/lib/seed-close.mjs` holds the
list (`debug.log`, `.DS_Store`, `Thumbs.db`, `nul`, `Crashpad/` segments,
case-insensitive); the guard runs before any write, foreign claim or not,
sharing the foreign-claim guard's single `git status` read.

## Acceptance criteria

- [x] A stray untracked file matching the known-cruft denylist (e.g. a
      `debug.log` dropped by a crashed browser) never lands silently in a
      close commit — close refuses and names it, with the resolution in
      the message, whether or not any foreign claim exists
- [x] Files the closing ticket legitimately created are still committed
      with no new prompt or flag — the single-editor path is unchanged
- [x] The `--note-file` two-commit path holds the same guarantee, refused
      before either commit
- [x] Tests cover: cruft alone at close time, cruft alongside the ticket's
      own new files (only the cruft named), the same close succeeding once
      the cruft is deleted, and the denylist matching by exact basename or
      directory segment — never by substring
