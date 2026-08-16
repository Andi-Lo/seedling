---
Title: Fix to-tickets SKILL.md stale local-tracker section
Status: ready-for-agent
Blocked by: none
---

## What to build

`~/.claude/skills/to-tickets/SKILL.md`'s "Local files" publishing step still says `.scratch/<feature-slug>/issues/<NN>-<slug>.md` and describes a flat single-file-per-ticket layout — stale from before this repo renamed `.scratch/` to `.seed/`, and it never matched this repo's actual convention (`spec.md` + `issues/NN-slug.md`, scaffolded via `seed-new-issue.mjs`). Point it at `.seed/` and defer to `docs/agents/issue-tracker.md`'s actual conventions instead of restating a layout inline, the same pattern `wayfinder`'s doc already uses (see its "Where the map... physically live is tracker-specific... Consult the tracker doc's..." line).

## Backlog rationale

Held back for now: the user is planning to move skills from the global `~/.claude/skills` library into this repo under `./agents`, at which point `to-tickets` (and every other skill) will live somewhere else and get edited in that migration instead. Revisit this ticket once that migration lands — either it gets folded into the migration's own tickets, or done directly against the new in-repo skill location.

## Acceptance criteria

- [ ] `to-tickets/SKILL.md`'s local-tracker section no longer mentions `.scratch/`
- [ ] It defers to the target repo's own tracker doc (e.g. `docs/agents/issue-tracker.md`) rather than hardcoding a layout, so it stays correct across repos with different tracker conventions
