---
Title: Skip the Stop gate's test:scripts step on a turn that changed nothing since the last gate run
Status: ready-for-agent
Blocked by: none
---

## What to build

The `Stop` hook entry in `.claude/settings.json` has no `matcher` and `runGateSteps`
(`.claude/hooks/lib/quality-gate-runner.mjs`) is an unconditional loop — every turn end runs all
five `GATE_STEPS`, including `test:scripts` (722 tests, ~73-90s per ticket 46's own measurements),
whether or not the turn touched any file. A turn that only answered a question, or only edited a
ticket/doc file that `test:scripts` doesn't cover, pays the full cost anyway.

Add a way for `test:scripts` specifically to be skipped when nothing that could affect its outcome
has changed since the last time it actually ran and passed in this worktree. Keep the other four
steps (lint, issue frontmatter, memory log, skills contract) running unconditionally — they're
each under ~10s combined and a `.md`-only edit can still fail issue-frontmatter validation, so
skipping them buys little and risks more.

The hard part is defining "nothing changed" correctly, not the skip mechanism itself:

- Must cover both committed and uncommitted state — a `git merge`/`rebase`/`pull` that changed
  tracked test-relevant files with a clean working tree still needs a rerun; so does an uncommitted
  edit that's staged but not yet committed.
- Must be scoped to this worktree. Each worktree already resolves its own gate cwd via
  `resolveGateCwd`/`CLAUDE_PROJECT_DIR` (`.claude/hooks/lib/quality-gate-executor.mjs`); whatever
  cache backs this must live inside that same worktree, not shared globally, or one worktree's
  clean tree could wrongly skip another's dirty one.
- Must not go stale across the tools test:scripts actually depends on but doesn't obviously touch
  — `package.json` (script definition itself, `--test-concurrency`/`--test-timeout` flags),
  `scripts/lib/quiet-test-reporter.mjs` (the reporter test:scripts is invoked with). A signature
  scoped only to the four test-file globs would miss a change to any of these.
- `/orchestrate` runs every subagent inside the orchestrating session's own worktree
  (`.seed/agents/docs/quality-gate-hooks.md`'s `Stop` section) — several sessions' `Stop` firing
  against the same physical tree in sequence. The skip must key off the tree's actual current
  state at `Stop` time (not "some session ran the tests recently"), so a subagent that just edited
  something the previous subagent's cached pass didn't cover still triggers a real rerun.

Investigate the simplest signature that's still correct under those constraints — e.g. the current
`HEAD` SHA plus a hash of `git status --porcelain` (covers staged and unstaged changes together)
compared against the signature recorded the last time `test:scripts` actually ran and passed in
this worktree — before committing to an implementation; a narrower "only diff the test file globs"
signature looks appealing but is the exact shape of the config/reporter blind spot above.

## Acceptance criteria

- [ ] A `Stop` turn where the tracked/staged tree is byte-identical to the last turn's — after
      that turn's own gate run passed — completes without re-running `test:scripts`
- [ ] A turn that changes any file `test:scripts` could plausibly be affected by (a test file, a
      file under `scripts/lib`/`.seed/scripts/lib`/`.seed/ui`/`.claude/hooks/lib`,
      `package.json`, or the quiet-test-reporter) always re-runs it, never skips
- [ ] A merge/rebase/pull that lands new commits without leaving the working tree dirty still
      triggers a re-run on the next `Stop` (no stale skip from a clean-tree false positive)
- [ ] The skip is scoped per worktree — a cached "clean, tests passed" state in one worktree never
      lets a different worktree's `Stop` skip `test:scripts`
- [ ] `npm run format`, `npm run lint`, and `npm run test:scripts` all pass
