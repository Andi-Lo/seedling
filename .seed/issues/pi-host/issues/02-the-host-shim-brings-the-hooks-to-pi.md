---
Title: The Host shim brings the hooks to pi
Status: ready-for-agent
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
