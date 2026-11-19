# Tracker internals: records, INDEX.md, and close staging

Why the tracker behaves as it does: citing a spec, where a feature lands in `INDEX.md`, recovering from a failed close. Everyday conventions and the start/close commands are in `.claude/skills/seed/docs/issue-tracker.md`.

## Records are immutable

A spec and a closed ticket are **records** (`CONTEXT.md` defines both): written once, never amended. The frontmatter fence is bookkeeping, so `State:` can be added once to a sealed spec that lacks it, and is never rewritten; a body never changes.

Diverge by citing. A ticket that diverges from its feature's spec cites the spec and states the divergence in its own body (precedent: `.seed/issues/seed-ui/issues/10-board-view-grouped-by-status.md`). If triage accepts it, the ticket's text, or an ADR for a hard-to-reverse or surprising decision, becomes the decision record; the spec stays untouched. Anything found after a ticket closes goes into a new ticket that references it (the findings rule in `.claude/rules/seedling.md`).

### `State:` frontmatter

A `spec.md` may open with the issue files' `---`-fenced shape, holding one field, parsed by the same `parseFrontmatter`:

```
---
State: <effort|area>
---
```

Its only valid values are `effort` and `area`. It is written once, at founding or later to a sealed spec that lacks it, and never rewritten; the fence is bookkeeping, not record, so adding it leaves the spec body untouched. It names the feature's kind (State/Effort/Area in `CONTEXT.md`), not whether it has finished; `done` is not a valid value, since completion is computed from the tickets. A `spec.md` with no `State:` line, or a feature with no `spec.md` (only `map.md`, like `branding`), reads as `effort`. `seed.mjs validate` rejects only an explicit invalid value.

## `.seed/.local/INDEX.md`

A git-ignored, generated, read-only rollup: one line per feature directory under four headings, each showing `<done>/<total> done`, or `no tickets yet` for a directory with no `issues/`. A ticket is terminal when its `Status:` is `done`, `wontfix`, `resolved` or `superseded`; anything else is outstanding.

`computeBucket` in `.claude/skills/seed/scripts/tracker/tracker.mjs` places each feature from its tickets' `Status:` and its `State:`:

1. **`## In progress`**: at least one ticket that is neither `needs-triage` nor terminal, and at least one terminal ticket. Sorted by last activity, most recent first.
2. **`## Open`**: at least one non-`needs-triage`, non-terminal ticket and no terminal ones. Alphabetical.
3. **`## Parked`**: nothing actionable: no tickets, every non-terminal ticket `needs-triage`, or every ticket terminal under `State: area`. Alphabetical.
4. **`## Done`**: at least one ticket, every ticket terminal, `State` not `area`. Alphabetical. An Area never reads as done, so a perennial component (`seed-ui`, `harness-hardening`) does not invite a near-duplicate sibling feature.

A `needs-triage` ticket never makes a feature actionable, so a feature whose only outstanding tickets are `needs-triage` parks, even alongside completed ones.

Last activity is `git log -1 --format=%ct -- .seed/issues/<feature>/` at index time: any commit touching the feature's `spec.md`, `map.md` or tickets counts. It uses git log because mtimes do not survive a fresh clone.

`.claude/skills/seed/scripts/tracker/index/index.mjs` regenerates the index. The format hook (`planFormatAndIndex` in `.claude/skills/seed/scripts/hooks/registry.mjs`) runs it after a `Write`, `Edit` or `MultiEdit` of a ticket file, and a `Bash` hook after `git merge`, `pull` or `rebase` (see `.claude/skills/seed/docs/quality-gate-hooks.md`). Other `Bash` edits (`sed`) are not caught: run `node .claude/skills/seed/scripts/seed.mjs index` to update it at once. Never hand-edit `INDEX.md`; the next regeneration overwrites it.

Hand-editing a ticket is the **human triage path**: flip its `Status:` line yourself (`needs-triage` → `wontfix`, say; valid values are under Conventions in `.claude/skills/seed/docs/issue-tracker.md`), optionally with a line under its `## Comments` heading saying why. That is the whole action; the index catches up. While `seed.mjs ui` runs, its watcher (`.claude/skills/seed/scripts/ui/server.mjs`) regenerates `INDEX.md` on any change under `.seed/issues/` within its debounce window, so a text editor, `sed` or `git checkout` needs no Claude Code.

`seed.mjs close <path> --status wontfix [--note-file <path>]` is the committed alternative (issue-tracker.md's "The start/close ritual"): it sets the terminal status, regenerates `INDEX.md` and commits. Use it when the triage decision should be committed now rather than swept into the next `seed.mjs close`.

## Close staging and foreign claims

Staging is scoped, not `git add -A`. `seed.mjs start` records the tree's dirty paths as a claim-time baseline; `seed.mjs close` stages what changed since then, plus the ticket file. It never stages a path already dirty at claim time, even one this ticket edits, because close cannot tell that edit from a peer's. A clean tree at claim time stages everything. Each withheld path is printed after the commit with the reason "dirty before this ticket was claimed".

A removal the ticket's work already staged (`git rm`, `git rm --cached` under a new `.gitignore` rule, the old path of a `git mv`) is part of the ticket's work and lands in its commit. Close skips `git add` for it, since `git add` rejects a path whose removal the index already records, and the commit report lists it.

Before staging, `seed.mjs close` checks `.seed/.local/sessions.json` for a live foreign claim (another session's ticket with no `closedAt`, the detector the `Stop` gate in `.claude/skills/seed/docs/quality-gate-hooks.md` uses). If one exists, it refuses and names every dirty path outside this ticket's bookkeeping (the ticket file, the session store, the note file). That guard is the only refusal over dirty paths; scoping only narrows what an unrefused close stages.

The baseline does not catch a peer who starts writing after the claim; `seed.mjs start`'s main-worktree refusal (issue-tracker.md's "The start/close ritual") covers that by keeping sessions out of a shared tree.

Close refuses a ticket whose `Status:` is already terminal, since it is a record. To re-run a close that failed partway through its git step, set `Status:` back by hand first.

`--note-file` takes a path because `npm run` forwards arguments through a shell that silently truncates a value at its first newline, in both the ticket and the commit body. The retired `--note` flag fails with that explanation.
