---
Title: The Host shim brings the hooks to pi
Status: done
Blocked by: 01
---

## What to build

The **Host shim** connects pi's events to the existing hook dispatcher, and `sync --pi` writes it. It delivers the spec's Hooks under pi stories and the `/seed` alias (16, 17, 23–31, 39–41), at seam 2 (the shim's pure translation), plus the shim's file written by the installer at seam 1. The Implementation Decisions on the shim, the Stop cap, the alias and `SEED_SESSION_ID` apply.

Riskiest first. The spec's Further Notes names three pi assumptions: that an extension can register a `/seed` command, that it can set the Bash tool's environment, and that it can load a plain `.mjs` file. Check each in a real pi session before building on it, and record each result in `## Built`. If one fails, the spec's fallback applies: rewrite `/seed` to `/skill:seed` at the copy boundary for the alias; for the environment, hand `SEED_SESSION_ID` to `start` and `close` through a channel pi does allow; for the file type, the shim cannot be TypeScript or pre-built without breaking ADR 0011's no-build rule, so stop and say so, since that changes the spec.

Hooks that have no pi equivalent (`SubagentStart`) are skipped. A hook that throws contributes nothing. No hook check is copied into `seed.mjs start` or `seed.mjs close`.

## Acceptance criteria

- [x] Each of the three pi assumptions is checked in a real pi session before the shim is built, and the result of each is written in `## Built`.
- [x] The shim's translation is pure functions: a fake pi event gives the Claude-shaped payload the dispatcher's recorded-payload tests already use, and the dispatcher's answer gives the pi result; both are covered by tests that need no pi install.
- [x] A denied write to a `.env` path, a ticket-creation guard denial, and an unbounded-find denial each block the pi tool call with the reason.
- [x] The format hook, the comment-ratio gate and the session-start check run for the matching pi events.
- [x] A failing gate step forces a continue from pi's settle hook at most twice per turn; after the cap, pi settles and the failing step's output is printed. A passing gate forces nothing.
- [x] A hook that throws contributes nothing and does not stop pi; `SubagentStart` is skipped without error.
- [x] The shim exports `SEED_SESSION_ID` into the Bash tool's environment and every dispatcher call, and sets the payload `session_id` to the same value.
- [x] `/seed <command>` runs the skill in pi, and `/skill:seed <command>` keeps working.
- [x] `sync --pi` writes the shim, and a second run changes nothing; `sync` with no flag writes no shim.
- [x] `npm run lint` and `npm run test:scripts` pass.

## Built

- `.claude/skills/seed/scripts/pi/translate.mjs` and its adjacent test hold the pure translation seam. The `pi/` feature folder follows the bundle's feature grouping.
- `.claude/skills/seed/scripts/pi/shim.mjs` exports `registerShim(pi, { createBashTool, runHook })`. It wires session start, tool authorization, post-edit checks, input aliasing, and the bounded Stop continuation. Its adjacent test exercises fake Pi events against the real dispatcher, including the consumer's formatter and session-start check.
- `.claude/skills/seed/scripts/pi/run-hook.mjs` runs the existing dispatcher in a subprocess with its session environment and event timeout. Its adjacent test exercises the subprocess and failure paths. These modules require no Pi installation for their tests.
- The existing tracker ritual and dispatcher test fixtures clear an inherited `SEED_SESSION_ID` before applying their explicit test identity. `tracker/close/batch-ritual.test.mjs` covers isolation from a hosting Pi session while preserving an explicit neutral-session override.
- `bin/sync.mjs` writes `.pi/extensions/seed/index.js`, which imports Pi's Bash factory and passes it to the bundle shim. `bin/sync.test.mjs` checks the installed entry, its update, idempotence, and host isolation. No dispatcher or tracker check is duplicated.
- **Command assumption:** the initial Pi 1.4.0 probe registered a command but could not execute the skill through it. A second probe enabled `expandPromptTemplates` on `sendUserMessage`; the skill expanded, but print mode disposed the session before the programmatic run completed. The shim uses the verified `input` transform instead. Both `/seed help` and `/skill:seed help` complete through the real loader. Autocomplete lists `/skill:seed`, not `/seed`.
- **Environment assumption:** the initial probe and the finished shim both set `SEED_SESSION_ID` through `createBashTool`'s `spawnHook`. A real Bash command prints identical Seed and Pi session IDs. The override forwards all five execution arguments to preserve Pi's tool environment.
- **File-type assumption:** explicit `.mjs` loading worked in the initial probe; automatic discovery requires `.js` or `index.js`. The finished shim loads through the discovered JavaScript entry without TypeScript or a build. The Pi package import stays in that entry because native `.mjs` imports cannot resolve Pi's loader aliases.
- **Real Pi smoke:** an isolated agent directory, a scratch Git repository installed by `sync --pi`, and a scripted localhost OpenAI-compatible server exercise both command spellings without a login or subscription quota. Each run loads the rules, blocks a `.env` write, exports the session ID to Bash, and makes exactly five provider requests: the write, Bash, a final answer, and two Stop continuations. The failing gate output reaches stderr after the cap.

## Comments

### Progress note — work paused, ticket still claimed

**Done.** The three pi assumptions are checked in real pi 1.4.0 (installed globally), with no login and no quota. The harness was a scripted local OpenAI-compatible server, a throwaway probe extension, `PI_CODING_AGENT_DIR` pointing at an empty folder, and `pi -p --approve --no-session --provider fake --model fake-model`. Results:

1. **`/seed` alias.** `pi.registerCommand('seed')` registers, but its handler cannot run the skill: `pi.sendUserMessage('/skill:seed …')` is not expanded, and pi sent empty-context requests in a loop. An `input` handler returning `{ action: 'transform', text: '/skill:seed …' }` works: pi expanded `<skill name="seed" location=".pi/skills/seed/SKILL.md">` and the run completed. The alias is therefore an `input` transform (`aliasInput`), which also leaves `/skill:seed` untouched. `/seed` will not show in the slash-command menu.
2. **Bash tool environment.** Works. Override `bash` with `createBashTool(cwd, { spawnHook })` registered through `pi.registerTool`, and set `SEED_SESSION_ID` from `context.env.PI_SESSION_ID` (equal to `ctx.sessionManager.getSessionId()`). The override's `execute` must forward its fifth argument (the tool context) to `bash.execute`, or pi's own `PI_*` variables vanish from the command.
3. **Plain `.mjs`.** `-e file.mjs` loads. Auto-discovery under `.pi/extensions/` loads `.js` and `<dir>/index.js` (ESM syntax, no package.json, no build) but not `.mjs`, directly or as `index.mjs`. A discovered `.pi/extensions/seed/index.js` containing `export { default } from '../../skills/seed/scripts/pi/shim.mjs'` loads the shim kept as `.mjs` in the bundle. This keeps ADR 0011's no-build rule: the file type needs no TypeScript, only a one-line `.js` entry. Project extensions load only after project trust (`--approve` in print mode).

Also confirmed: a `tool_call` handler returning `{ block: true, reason }` reaches the model as the tool result carrying the reason; `agent_before_settle` returning `{ continue: true, entries: [custom_message …] }` makes pi send another model request with the message as user text (counted per turn; `input` and `before_agent_start` do not fire again on a forced continue, so reset the cap on `input`); `event.outcome` is `completed | aborted | error`, so force a continue only on `completed`. `.pi/APPEND_SYSTEM.md` from ticket 01 reaches pi's system prompt.

**Committed.** `.claude/skills/seed/scripts/pi/translate.mjs` and `translate.test.mjs`: the pure seam (event mapping, payloads, interpretation of PreToolUse, PostToolUse, SessionStart and Stop decisions, the cap of two, `aliasInput`). 12 tests pass.

**Left to do.**

- `scripts/pi/shim.mjs`: `registerShim(pi, { createBashTool, runHook })` wiring plus an async default export that imports `createBashTool` from `@earendil-works/pi-coding-agent` (no pi import at module top, so node:test needs no pi). Handlers: `session_start` (SessionStart, notice, context carried into the next `before_agent_start` message), `tool_call` (PreToolUse: block, patch `event.input.command`, stash context for `tool_result`), `tool_result` (PostToolUse: append text; the context stashed for that call), `agent_before_settle` (Stop, only when `outcome === 'completed'`, cap 2, counter reset on non-extension `input`), `input` (alias), bash override. Every handler in try/catch so a throwing hook contributes nothing. Skip events where `piEventFor` is `null`.
- `scripts/pi/run-hook.mjs`: async spawn of `node ../seed.mjs hook <Event>` with the payload on stdin, `SEED_SESSION_ID` in the env, timeouts 600/300/60 as in `bin/sync.mjs`, `{}` on any failure.
- `shim.test.mjs`: fake `pi` recorder plus the real dispatcher in-process (`dispatch()`) to prove a `.env` write, the ticket-creation guard and the unbounded `find` each block with the reason; spawnHook sets `SEED_SESSION_ID`; the Stop cap; a throwing `runHook`.
- `bin/sync.mjs`: `HOSTS.pi` writes `.pi/extensions/seed/index.js` (the one-line re-export above, path derived from the host's bundle path); `--claude` writes none; seam 1 tests for presence, no `.claude` string, and idempotence. Note ticket 01's `.pi/`-tree exact-list test will need the entry added.
- Add `scripts/pi/` files to any structure or manifest check that complains; run the real shim once in pi with the fake server as a smoke check.
- Write `## Built` with the three results above, tick the criteria, `seed:close`.

**Branch.** `worktree-pi-host-01-sync-pi` in `.claude/worktrees/pi-host-01-sync-pi`, with ticket 01 closed on it. The probe harness lived in the session scratchpad and is not committed; the recipe above rebuilds it.

### Verification — shim complete, Windows gate blocks closure

The resumed checkout holds this branch at `I:/workspace/seedling`, the main worktree. The session rebound the existing claim with the explicit `SEED_ALLOW_MAIN_WORKTREE=1` override; no default-branch work was started.

`npm run lint` passes. The focused Pi and installer tests pass: 54 tests, excluding the existing package-packing test that cannot spawn `npm` on Windows. The full suite fails on 13 tests. An isolated worktree at unchanged `d278b20` produces the same 13 failure names: Windows path assertions, symlink permissions, POSIX shell expansion, npm spawning, and process cleanup. The baseline worktree was removed after comparison. This criterion stays unchecked, and the Issue stays claimed; no gate was bypassed.

Local evidence lives in the ignored `.tmp/pi-host-focused.log`, `.tmp/pi-host-tests.log`, and `.tmp/pi-host-baseline.log`. `sync --pi` installed this checkout into `.pi/`; a second run reports `Already up to date.` The generated installation is excluded through this checkout's `.git/info/exclude`, not committed as a second source tree. Reload Pi and trust the project resources to activate the installed skill and hooks in the current shell.

### Live-shell verification — inherited test identity isolated

Reload loaded the Seed skill and generated instructions into this session. `/seed help` expanded the skill, and the real Stop hook ran the gate. That run exposed seven additional test failures: subprocess fixtures inherited the hosting Pi session's `SEED_SESSION_ID`, which took precedence over their fake Claude identities.

A regression test reproduced the leak before the fix. The ritual and dispatcher test subprocesses clear the inherited override while preserving one supplied explicitly by a test. All 49 start and Batch ritual tests pass inside the live Pi shell. The full suite reports 902 passed, 13 failed, and 1 skipped across 916 tests; its failure names match the unchanged-HEAD baseline again. The remaining Windows-portability failures still block closure.

### Gate unblocked by fixes #04

The user approved a separate receipt, `.seed/issues/fixes/issues/04-the-script-test-suite-runs-on-windows-without-elevated-privileges.md`. Its test-harness portability fixes leave the full suite green inside this live Pi session: 932 passed, 1 existing skip, and no failures across 933 tests. `npm run lint` passes with no errors. The local Pi installation produces unused-disable warnings because it mirrors the bundle outside the maintainer linter's source-path exemption; those warnings do not fail the gate.

The Windows test fixes are recorded separately before this Issue closes. The session then claims and closes fixes #04, keeping one live claim at a time.
