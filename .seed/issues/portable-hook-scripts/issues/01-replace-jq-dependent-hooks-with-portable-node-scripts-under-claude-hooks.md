---
Title: Replace jq-dependent hooks with portable Node scripts under .claude/hooks/
Status: done
Blocked by: none
---

## What to build

`jq` is absent from this machine, so every `jq`-piped hook in `.claude/settings.json` silently fails open — most seriously, the `.env`-file edit block currently does nothing. Extract each hook's decision logic into small, dependency-free Node scripts under a new `.claude/hooks/` directory (pure logic in `.claude/hooks/lib/*.mjs`, thin stdin/stdout CLI wrapper in `.claude/hooks/*.mjs`), mirroring the `.seed/scripts/lib/*.mjs` + `.seed/scripts/*.mjs` split already used for `seed-check-ticket.mjs`/`seed-check-ticket-hook.mjs`. Rewire `.claude/settings.json` to call these scripts via `node $CLAUDE_PROJECT_DIR/.claude/hooks/<name>.mjs`, and normalize backslash path separators in every path-matching check so the hooks work on Windows. Ship the new scripts through the existing `dist`/`apply` distribution mechanism so both `seedling` and its consumers (e.g. `travel-planner`) get working hooks. See [spec.md](../spec.md) for full rationale; rolling this out to `travel-planner` itself is explicitly out of scope (manual `npx seedling apply` later).

Four hooks convert:

- `.env`-file edit block (`PreToolUse`, `Write|Edit`) — deny.
- Ticket-creation guard (`PreToolUse`, `Write`) — deny new `.seed/issues/*/issues/*.md` files not created via `seed-new-issue.mjs`.
- Formatter/linter/`INDEX.md`-regen (`PostToolUse`, `Write|Edit`) — still shells out to `prettier`/`eslint`/`seed-index.mjs`; only the JSON-parsing and path-matching wrapper moves to Node.
- Noisy-Bash-output trimmer (`PreToolUse`, `Bash`).

Plus the `Stop` gate's failure-reporting step (currently `jq -n` building the block JSON) factors into a small shared script, callable from any project's `Stop` command chain regardless of what ran before it.

## Acceptance criteria

- [x] Writing/editing a path matching `.env` (root or nested, forward- or back-slash) is denied by the `PreToolUse` hook, verified by a real `Write`/`Edit` call against a disposable path
- [x] Writing a new file under `.seed/issues/<feature>/issues/` that doesn't already exist is denied unless it goes through `seed-new-issue.mjs`; editing an existing ticket file is unaffected
- [x] Editing any file runs `prettier --write` (and `eslint --fix` for `.ts`/`.mjs`/`.js`) via the `PostToolUse` hook, and editing a ticket file under `.seed/issues/*/issues/*.md` regenerates `.seed/issues/INDEX.md` — both verified with backslash-path inputs
- [x] A noisy, non-piped `npm run test`/`build`/`vitest`/`jest`/`tsc` Bash command still gets `2>&1 | tail -n 150` appended by the `PreToolUse` trimmer
- [x] A real lint or test failure at `Stop` still produces a valid `{"decision":"block","reason":...}` JSON via the shared failure-reporting script, not a silent pass-through
- [x] None of the four hooks' CLI wrappers or the `Stop`-gate helper invoke `jq` anywhere
- [x] Each hook's pure decision function has `node:test` unit tests (allow case, deny case, backslash- and forward-slash-path inputs, any hook-specific exemption) in the `seed-tracker.test.mjs` style, passing via `npm run test:scripts`
- [x] `.claude/settings.json` wiring for the converted hooks uses `$CLAUDE_PROJECT_DIR` and works when the session runs from a worktree other than the main checkout
- [x] New `.claude/hooks/*.mjs` files (lib + CLI) are added to `scripts/lib/dist-manifest.mjs`'s `copy` tier and `dist-build.test.mjs` continues to pass
- [x] A new ADR alongside `docs/adr/0001-distribution-via-git-url-dependency.md` documents the `.claude/hooks/` portable-scripts tier
- [x] `docs/agents/quality-gate-hooks.md` is updated to describe each converted hook and documents the manual stdin-simulation verification recipe (`node -e "..." | node .claude/hooks/<name>.mjs`)
- [x] `npm run format` and `npm run lint` pass
