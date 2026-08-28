---
Title: seed:close must not sweep stray untracked files it was never told about
Status: ready-for-agent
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

## Acceptance criteria

- [ ] A stray untracked file that no part of the closing ticket created
      (e.g. a `debug.log` dropped by a crashed browser) never lands
      silently in a close commit — close either refuses naming it or
      leaves it behind, per the resolved design
- [ ] Files the closing ticket legitimately created are still committed
      with no new prompt or flag — the single-editor path is unchanged
- [ ] The `--note-file` two-commit path holds the same guarantee
- [ ] Tests cover: stray untracked cruft at close time, a ticket's own new
      files at close time, and both together
