---
Title: Make the shipped skill set usable inside seedling
Status: ready-for-agent
Blocked by: none
---

## What to build

Seedling owns 32 Skills and cannot use one of them. They live at `skills/`, and Claude Code only discovers `.claude/skills/` — a location the manifest creates in a _consumer's_ tree (`directories: [{ from: 'skills', to: '.claude/skills' }]`) and never here. So every session working on seedling itself runs without the Skill set seedling ships, in the main checkout and in every worktree alike.

That is not a theoretical loss. `code-comments` is one of the 32, and the comments written across tickets 04 and 07–08 break its rules — a session that could have loaded it would have written them differently. Ticket 10 is the cleanup; this ticket is why the cleanup was needed.

The retired symlink-based `sync-skills` used to bridge this gap by pointing `.claude/skills/` at a local checkout. It was retired in ticket 02 for good reasons — symlinks cannot serve cloud or ephemeral sessions, which is exactly why consumers vendored their own copies — so the fix here must not reintroduce that dependency on one machine's filesystem.

Decide and record how `skills/` becomes discoverable in this repo. The obvious candidates: commit `.claude/skills/` as a real copy (works everywhere, duplicates 91 files in git), generate it from `skills/` in a setup or preflight step (one source of truth, needs the step to have run), or make `.claude/skills` a symlink for local work only (cheapest, fails the case that retired `sync-skills`). Whichever wins, a check must fail loudly when the two trees disagree, or this silently rots the same way the manifest and the README table did.

Note the interaction with ticket 03, which realigns the harness-coupled Skills and adds a contract test over them: that test asserts things about `skills/`, while this ticket decides what a second copy of that tree means. Whoever lands second should not leave two trees that nothing compares.

## Acceptance criteria

- [ ] Claude Code sessions in this repo can invoke the Skills seedling ships, in the main checkout and in a worktree
- [ ] The chosen mechanism works without depending on a personal `~/.claude/skills` checkout, so cloud and ephemeral sessions get the same set
- [ ] `skills/` remains the single source of truth — any second copy is derived, never hand-edited
- [ ] A check fails when the discoverable copy and `skills/` disagree
- [ ] An ADR or a note in the existing ADR 0004 records which mechanism was chosen and what was rejected
- [ ] `npm run format` and `npm run lint` pass
