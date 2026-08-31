---
Title: npm run sync-default-branch brings a worktree's branch up to date with the default branch
Status: ready-for-agent
Blocked by: none
---

## What to build

From inside a non-main worktree, `npm run sync-default-branch` fetches `origin` and brings the current branch up to date with `origin/<default-branch>` — automatically, with no CLI flags. It picks the strategy itself: rebase if the current branch has never been pushed under its own name (`origin/<branch>` doesn't exist), merge if it has (never rewriting a shared/reviewed history). On success it prints the exact next command (`git push -u origin <branch>` after a rebase, `git push` after a merge) — it never pushes on its own. On a real conflict it stops and leaves the repo exactly where git left it, mid-rebase/mid-merge — never `--abort` — and names `skills/resolving-merge-conflicts/SKILL.md` in its output.

It refuses cleanly (no git state touched, `console.error` + non-zero exit) before doing anything, in three cases: a dirty working tree (never auto-stashes — `git stash` is shared across every worktree of the repo), running from the repository's main worktree (nothing to sync there), and the current branch already being the default branch.

See `.seed/issues/worktree-sync/spec.md` for the full rationale (why `scripts/`, why no flags, why merge-vs-rebase is chosen automatically, why refusals over auto-stashing).

Split into `scripts/lib/sync-default-branch.mjs` (precondition checks, strategy selection, command construction) with a thin `scripts/sync-default-branch.mjs` CLI entry point, mirroring the `reap.mjs`/`lib/reap.mjs` and `release.mjs`/`lib/release.mjs` split exactly. Reuse `defaultBranch`/`currentBranch`/`git` from `scripts/lib/reap.mjs` and `isWorkingTreeClean` from `scripts/lib/release.mjs` — don't re-detect or re-implement. Reimplement (don't import) the main-worktree check locally in `scripts/lib/`, following the same bundle-boundary reasoning `.seed/scripts/lib/seed-git.mjs`'s `isMainWorktree` already gives for not importing across the `.seed/` boundary in the other direction.

Tests live at `scripts/lib/sync-default-branch.test.mjs`, following `scripts/lib/reap.test.mjs`'s pattern: real throwaway git repos built per test (`mkdtempSync` + `git init -b master` + a fixture commit), real git commands, no mocking — covering both refusals, both strategy selections, a clean success case for each strategy, and a genuine conflict left mid-operation (not aborted) for each strategy.

Wire the new files into `scripts/lib/dist-manifest.mjs`'s `copy` list and `consumerScripts`, and add a README.md script-table row — `scripts/lib/manifest-coverage.test.mjs` and `scripts/lib/readme-scripts.test.mjs` fail `npm run test:scripts` without them.

## Acceptance criteria

- [ ] `npm run sync-default-branch` fetches `origin --prune` and updates the current branch onto `origin/<default-branch>`, choosing rebase when `origin/<current-branch>` doesn't exist and merge when it does
- [ ] Refuses (no git state changed) on a dirty working tree, when run from the main worktree, and when the current branch already equals the default branch
- [ ] On success, prints the correct next push command for the strategy used (`git push -u origin <branch>` for rebase, `git push` for merge) and never pushes
- [ ] On a conflict, exits non-zero, never runs `--abort`, and names `skills/resolving-merge-conflicts/SKILL.md` in its output
- [ ] `scripts/lib/sync-default-branch.test.mjs` covers every refusal, both strategies' success paths, and both strategies' conflict paths against real throwaway git repos
- [ ] `scripts/sync-default-branch.mjs`, `scripts/lib/sync-default-branch.mjs`, and `scripts/lib/sync-default-branch.test.mjs` are in `dist-manifest.mjs`'s `copy` list; `sync-default-branch` is in `consumerScripts`; README.md's script table has a row for it
- [ ] `npm run format`, `npm run lint`, and `npm run test:scripts` all pass
