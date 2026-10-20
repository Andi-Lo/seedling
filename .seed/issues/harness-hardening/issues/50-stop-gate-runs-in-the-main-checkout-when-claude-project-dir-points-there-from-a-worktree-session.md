---
Title: Stop gate runs in the main checkout when CLAUDE_PROJECT_DIR points there from a worktree session
Status: needs-triage
Blocked by: none
---

## What to build

A desktop-app session whose working directory is a worktree under `.claude/worktrees/<name>/` can still get `$CLAUDE_PROJECT_DIR` set to the main checkout. `resolveGateCwd()` (`.claude/hooks/lib/quality-gate-executor.mjs`) trusts that variable, so the Stop gate lints and tests the main checkout instead of the worktree the agent edited. Every `node $CLAUDE_PROJECT_DIR/.claude/hooks/*.mjs` entry in `.claude/settings.json` also loads the main checkout's copy of the hook scripts.

Observed 2026-10-20 in session `seedling-version-marker-error-511430`: the comment-ratio sweep (`walkMjs('.claude')`) reported `.claude/worktrees/*/...` paths, and only the main checkout has that folder. Running from main also means the sweep descends into every sibling worktree and its `node_modules`, so the gate fails on code the session never touched.

An earlier session in the same worktree (2026-09-12) wrote `.seed/.gate-cache.json` inside the worktree, so `$CLAUDE_PROJECT_DIR` does follow the worktree in some sessions. What makes the two cases differ is still unknown.

Open design question: ADR 0002 picks `$CLAUDE_PROJECT_DIR` as the one anchor that survives cwd drift. Candidates:

- Anchor on `git rev-parse --show-toplevel` run from the Stop payload's `cwd`. This handles both subdirectory drift and worktrees.
- Keep `$CLAUDE_PROJECT_DIR` and switch to the payload's worktree only when that worktree is nested under it.

The ADR needs amending either way.

## Acceptance criteria

- [ ] With `CLAUDE_PROJECT_DIR` set to the main checkout and the Stop payload `cwd` inside a nested worktree, the gate runs its steps in the worktree root (unit test against `resolveGateCwd` or the run-quality-gate entry point)
- [ ] ADR 0002 states the anchor the gate actually uses
