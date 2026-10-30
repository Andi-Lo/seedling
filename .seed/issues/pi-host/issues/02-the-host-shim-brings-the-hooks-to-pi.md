---
Title: The Host shim brings the hooks to pi
Status: claimed
Blocked by: 01
---

## What to build

The **Host shim** connects pi's events to the existing hook dispatcher, and `sync --pi` writes it. It delivers the spec's Hooks under pi stories and the `/seed` alias (16, 17, 23–31, 39–41), at seam 2 (the shim's pure translation), plus the shim's file written by the installer at seam 1. The Implementation Decisions on the shim, the Stop cap, the alias and `SEED_SESSION_ID` apply.

Riskiest first. The spec's Further Notes names three pi assumptions: that an extension can register a `/seed` command, that it can set the Bash tool's environment, and that it can load a plain `.mjs` file. Check each in a real pi session before building on it, and record each result in `## Built`. If one fails, the spec's fallback applies: rewrite `/seed` to `/skill:seed` at the copy boundary for the alias; for the environment, hand `SEED_SESSION_ID` to `start` and `close` through a channel pi does allow; for the file type, the shim cannot be TypeScript or pre-built without breaking ADR 0011's no-build rule, so stop and say so, since that changes the spec.

Hooks that have no pi equivalent (`SubagentStart`) are skipped. A hook that throws contributes nothing. No hook check is copied into `seed.mjs start` or `seed.mjs close`.

## Acceptance criteria

- [ ] Each of the three pi assumptions is checked in a real pi session before the shim is built, and the result of each is written in `## Built`.
- [ ] The shim's translation is pure functions: a fake pi event gives the Claude-shaped payload the dispatcher's recorded-payload tests already use, and the dispatcher's answer gives the pi result; both are covered by tests that need no pi install.
- [ ] A denied write to a `.env` path, a ticket-creation guard denial, and an unbounded-find denial each block the pi tool call with the reason.
- [ ] The format hook, the comment-ratio gate and the session-start check run for the matching pi events.
- [ ] A failing gate step forces a continue from pi's settle hook at most twice per turn; after the cap, pi settles and the failing step's output is printed. A passing gate forces nothing.
- [ ] A hook that throws contributes nothing and does not stop pi; `SubagentStart` is skipped without error.
- [ ] The shim exports `SEED_SESSION_ID` into the Bash tool's environment and every dispatcher call, and sets the payload `session_id` to the same value.
- [ ] `/seed <command>` runs the skill in pi, and `/skill:seed <command>` keeps working.
- [ ] `sync --pi` writes the shim, and a second run changes nothing; `sync` with no flag writes no shim.
- [ ] `npm run lint` and `npm run test:scripts` pass.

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
