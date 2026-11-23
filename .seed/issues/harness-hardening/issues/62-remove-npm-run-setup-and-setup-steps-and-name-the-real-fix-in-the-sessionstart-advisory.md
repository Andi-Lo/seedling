---
Title: Remove npm run setup and setup.steps, and name the real fix in the SessionStart advisory
Status: ready-for-agent
Blocked by: none
---

## What to build

The SessionStart advisory tells a session whose environment is not ready to "Run `npm run setup`". No consumer has that script: `scripts/setup.mjs` is a v4 file that v5's `sync` never writes, so easy-crit, velato and drafty each get "Missing script: setup". In seedling's own repository the script checks the Node version, which the hook already does, then runs `npm install`.

`setup.steps` in `.seed/config.json` is dead too. The bundle ships it as a default in `gate/config.mjs`, but only `scripts/lib/setup.mjs` reads it, and that file never reaches a consumer.

Remove both, and let the advisory name the fix itself: a Node mismatch names the required major and how to switch with nvm or nvm-windows, and missing or inherited dependencies name `npm install`.

#60 decided this: a project that needs setup in a new worktree owns a SessionStart hook of its own, per "Adding your own checks and hooks" in `quality-gate-hooks.md`. Seedling ships no setup mechanism.

`bin/migrate/v4.mjs` keeps its own frozen list of v4's files and scripts, `setup` among them, and stays as it is.

## Acceptance criteria

- [ ] `scripts/setup.mjs`, `scripts/lib/setup.mjs`, `scripts/lib/setup.test.mjs` and `scripts/lib/node-version-parity.test.mjs` are gone, and so is the `setup` script in `package.json`.
- [ ] `DEFAULT_CONFIG` in `.claude/skills/seed/scripts/gate/config.mjs` has no `setup` section.
- [ ] `planSessionStart`'s messages never name `npm run setup`. A Node mismatch names the required major and the nvm / nvm-windows command to switch; a dependency fault names `npm install`. `session-start.test.mjs` asserts both.
- [ ] `quality-gate-hooks.md` describes neither `npm run setup` nor `setup.steps`; its "Environment readiness" section describes what the hook checks and what it tells the agent.
- [ ] The README's command table has no `npm run setup` row.
- [ ] No comment in the bundle or `scripts/` refers to `scripts/lib/setup.mjs` (`install-dependencies.mjs` and `session-start.mjs` both do today), and `scripts/lib/dist-manifest.mjs` lists none of the removed files, with `manifest-coverage.test.mjs` passing.
- [ ] `grep -rn "npm run setup\|setup\.steps"` outside `.seed/issues/`, `bin/migrate/` and `scripts/archive/` finds nothing.
