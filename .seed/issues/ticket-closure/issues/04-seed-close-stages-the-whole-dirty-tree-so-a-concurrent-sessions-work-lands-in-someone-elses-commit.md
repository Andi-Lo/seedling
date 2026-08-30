---
Title: seed:close stages the whole dirty tree, so a concurrent session's work lands in someone else's commit
Status: needs-triage
Blocked by: none
---

## What to build

`seed-close.mjs` stages with `stageAll(root, [...neverStage, ticket, INDEX_PATH])`, which is
`git add -A -- .` plus an exclude list. `neverStage` holds two entries: the machine-local session
store, and a `--note-file` that happens to sit inside the working tree. Everything else dirty —
staged, unstaged, or untracked, related to the ticket or not — goes into the ticket's commit.

That is deliberate, and half of it is load-bearing: a ticket's own new files are untracked at close
time, and sweeping is what catches them without asking the agent to enumerate what it touched. The
failure is the other half — the sweep cannot tell "this ticket's untracked file" from "somebody
else's untracked file."

### How it actually failed

On 2026-08-30 two Claude sessions worked this repo at once. One was mid-feature on `seed-ui`
(renaming the `scratch-ui` feature, adding tickets 06-11, editing `.seed/ui/`). The other closed
agent-memory ticket 20. The peer's last file write was at 02:25:33; the close ran at 02:25:56.

The resulting commit (`286b3f3`) carries ticket 20's ten files **and** the entire `seed-ui` rename,
six unrelated tickets, and two `.seed/ui/` edits — roughly 200 of its 300 changed lines belong to a
ticket it never touched, under a `Ticket:` trailer naming ticket 20. It was pushed before anyone
noticed, so it is now permanent: rewriting shared history to correct commit attribution is a worse
trade than living with it.

Two consequences beyond the noise:

- The peer session's tree went clean underneath it mid-work, with its changes committed by another
  agent under an unrelated message.
- `.seed/issues/seed-ui/issues/08-link-issues-to-their-commits-via-the-ticket-trailer.md` is a
  planned feature that renders an issue's commit from its trailer. Ticket 20 will render that diff.

### Why the existing guard doesn't cover it

The cruft guard added in `dd7fbf4` is a **denylist of known machine droppings** — `cruftPaths`
matches untracked paths against `CRUFT_BASENAMES`/`CRUFT_SEGMENTS`. It exists to stop `.DS_Store`
riding along, and it is right about that. It cannot help here: another session's ticket files and
source edits are legitimate repo content that no denylist should ever match. The gap is not
"unknown droppings" but "known-good files that belong to someone else."

### The open design question

**Should close stage only what it can attribute to the ticket, or refuse when the tree holds changes
it cannot attribute?** Both are plausible and they trade differently:

- **Attribute and stage a subset.** `stagePaths` already exists and is already used on the
  closure-note branch (`seed-close.mjs:143` stages just the ticket and `INDEX.md`), so selective
  staging is machinery the repo has rather than something to invent. The hard part is deciding what
  counts as "this ticket's": there is no record of which paths a session touched, and the session
  store binds a session to a ticket but not to files.
- **Refuse on unattributable changes.** Mirrors the cruft guard's existing shape — a pre-write
  refusal with a clear message — and needs no attribution model, only a way to distinguish "dirty
  because of this session" from "dirty because of someone else." Costs interactivity: a maintainer
  with an unrelated half-edit in the tree now cannot close until they stash it.

A third possibility worth weighing during triage: the session store already records a
session-to-ticket binding, and `dirtyPaths` already exists (`seed-git.mjs:56`). Recording _which
paths_ a session dirtied, rather than inferring it at close time, may be cheaper than either
guess — at the cost of writing to the store on a hot path.

Whatever lands should keep the property that made sweeping attractive: a ticket's own untracked
files must still be committed without the agent enumerating them by hand.

## Acceptance criteria

- [ ] TODO — set during triage, once the attribute-vs-refuse question is decided.
