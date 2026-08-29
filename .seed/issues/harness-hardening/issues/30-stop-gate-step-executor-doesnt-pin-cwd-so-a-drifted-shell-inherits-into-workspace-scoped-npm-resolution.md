---
Title: Stop-gate step executor doesn't pin cwd, so a drifted shell inherits into workspace-scoped npm resolution
Status: done
Blocked by: none
---

## What to build

`run-quality-gate.mjs`'s `executeStep` calls `execSync(step.command, { encoding: 'utf8', stdio:
[...] })` with no `cwd` option, so each `GATE_STEPS` command inherits whatever `process.cwd()` the
hook's Node process happens to have — which can drift to a package subdirectory if the invoking
session's shell `cd`'d there before `Stop` fired.

Observed live in a `velato` (a seedling consumer) session transcript
(`cf09bfb5-3aa3-4f8d-863a-c9aa7c6e6bc9.jsonl`, 2026-08-20): the agent ran `cd packages/web && npx
tsc --noEmit`, confirmed with `pwd`, then the next `Stop` gate run executed `npm run lint` from
that same drifted `packages/web` cwd. npm's workspace-aware script resolution then treated the bare
`npm run lint` as scoped to the `web` workspace member, which has never had its own `lint` script
(root's `npm run lint` → `eslint .` is the only one that exists) — producing `npm error Missing
script: "lint"` for `web@0.1.0`, a spurious gate failure with nothing wrong in the code.

Fix by pinning the executed command's `cwd` to `$CLAUDE_PROJECT_DIR` — the env var Claude Code
already sets for every hook invocation (ADR 0002), immune to shell-cwd drift by construction —
falling back to `process.cwd()` only for the documented manual-invocation case (`node
.claude/hooks/run-quality-gate.mjs` from a plain terminal, no hook env set).

`executeStep` currently lives unexported in the `.claude/hooks/` CLI wrapper, which
`docs/agents/quality-gate-hooks.md` documents as untested by design ("no automated harness for hook
wiring itself"). Extract it into `.claude/hooks/lib/quality-gate-executor.mjs` as `makeExecuteStep(cwd)`
alongside a pure `resolveGateCwd(env)` helper, mirroring the existing `resolveSessionId(env)` /
`readSessionStore(path)` injection pattern already used in this same file — makes the cwd-pinning
behavior unit-testable without shelling out to real `npm`/`eslint`.

## Acceptance criteria

- [x] `.claude/hooks/lib/quality-gate-executor.mjs` exports `resolveGateCwd(env)` (returns
      `env.CLAUDE_PROJECT_DIR`, falling back to `process.cwd()`) and `makeExecuteStep(cwd)` (returns
      an `executeStep`-shaped function whose `execSync` call is pinned to the given `cwd`)
- [x] A regression test proves a gate step still runs from the pinned root even when the test
      process's own cwd is a different, real subdirectory at call time — the exact shape of the
      original bug
- [x] `run-quality-gate.mjs` uses `makeExecuteStep(resolveGateCwd())` instead of its own inline,
      unpinned `executeStep`
- [x] `npm run test:scripts` passes
