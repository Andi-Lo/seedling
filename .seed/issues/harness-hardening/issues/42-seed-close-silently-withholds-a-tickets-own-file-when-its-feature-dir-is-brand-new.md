---
Title: seed-close silently withholds a ticket's own file when its feature dir is brand new
Status: needs-triage
Blocked by: none
---

## What to build

Found while running `/fix` in a consumer repo (drafty): closing the first-ever ticket under a
brand-new feature directory leaves that ticket's own file — and the feature's `spec.md` — silently
uncommitted, even though `seed:close` documents "plus its own bookkeeping (the ticket file)" as
always staged regardless of baseline.

**Repro:**

```bash
npm run seed:new-issue -- some-new-feature "A title"   # creates spec.md + issues/01-*.md, both untracked
npm run seed:start -- .seed/issues/some-new-feature/issues/01-a-title.md
# ...do the ticket's work, edit unrelated tracked files...
npm run seed:close -- .seed/issues/some-new-feature/issues/01-a-title.md
```

The close reports success and commits the code changes, but prints:

```
withheld (dirty before this ticket was claimed):
    .seed/issues/some-new-feature/
```

`git status` afterward shows `.seed/issues/some-new-feature/` still fully untracked — the ticket
file that the commit's own `Ticket:` trailer names was never actually committed.

**Root cause:** `git status --porcelain` collapses a wholly-untracked new directory into a single
line (`.seed/issues/some-new-feature/`) instead of listing the files inside it. `seed:start`
records that one collapsed-directory string as part of the claim-time baseline
(`baselineForTicket`); `seed:close` later computes today's dirty paths the same way and gets the
same collapsed string back (nothing inside the directory has been staged yet, so it's still fully
untracked). `planStagedPaths` in `.seed/scripts/lib/seed-close.mjs` (line ~125) checks
`bookkeepingSet.has(filePath)` against the _exact ticket file path_ — that never matches the
collapsed directory string, so the check falls through to `!baselineSet.has(filePath)`, which is
also false (the baseline holds the identical collapsed string), and the whole directory is
withheld. This reproduces for **any** brand-new feature's first ticket, not just a `/fix` receipt
under `fixes/` — the trigger is simply "the feature directory didn't exist before this ticket's
`seed:new-issue`, and `seed:start` ran before anything in it was staged," which is the documented,
normal sequence for opening a ticket in a feature that doesn't exist yet.

**Consequence:** every ticket closed this way leaves a broken receipt — the commit trailer
(`Ticket: <path>`) references a file that doesn't exist in git history until someone notices
`withheld` in the close output and manually commits it. Recorded as a repo-global gotcha in the
drafty consumer's own `.seed/memory/log.jsonl` in the meantime (workaround: check `seed:close`'s
`withheld` list and manually `git add`+commit anything that's actually this ticket's own
bookkeeping, rather than trusting a silence-free "Closed" message).

**Direction (not prescriptive — triage's call):** `planStagedPaths`'s bookkeeping match needs to
survive git's directory-collapsing, e.g. by matching a bookkeeping path as a prefix of a dirty
directory-shaped entry (`.seed/issues/some-new-feature/`, trailing slash) in addition to an exact
file match, or by calling `dirtyPaths`/`baselineForTicket` with `git status --porcelain
--untracked-files=all` so new directories are never collapsed in the first place — the latter is
probably the smaller, more general fix, since it also make the `withheld` report itself precise
(today it names a directory rather than the actual file that got swept).

## Acceptance criteria

- [ ] A ticket is the first one created under a brand-new feature directory (`spec.md` and the
      ticket file both untracked at `seed:start` time); after `seed:start` → (edit an unrelated
      tracked file) → `seed:close`, both the ticket file and `spec.md` are committed — `git status`
      shows a clean tree, not `.seed/issues/<feature>/` still untracked
- [ ] `seed:close`'s stdout no longer reports a whole feature directory under `withheld` for this
      case; anything it does report under `withheld` names actual file paths, not a
      directory-collapsed line
- [ ] Existing `seed-close.test.mjs` / `planStagedPaths` unit tests still pass, plus a new case
      covering a bookkeeping path inside a wholly-untracked new directory
