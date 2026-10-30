---
Title: sync --pi installs a working workflow in pi
Status: done
Blocked by: none
---

## What to build

The installer takes host flags and, with `--pi`, writes a working copy of the **Seed bundle** into `.pi/`. Afterwards `/skill:seed <command>` runs the workflow in pi, and two pi sessions hold separate claims. The slice delivers the spec's Syncing a host, The pi copy of the bundle, Session identity, and the always-on rules and no-subagent stories (1–15, 18, 19, 34–40, 43), at seam 1, and the Implementation Decisions on flags, the prefix rewrite, the append file, `SEED_SESSION_ID` and subagent wording.

Order inside the slice: the flags first, with `--claude` byte-identical to today's output, so the existing installer tests prove the default is unchanged; then the `.pi/` copy and its rewrite; then the rules in the append file; then `SEED_SESSION_ID`; then the conditional subagent wording in the references that delegate.

The spec's three pi assumptions (alias, Bash environment, plain `.mjs`) do not touch this ticket. It needs no pi session to verify: the installer's scratch-directory tests are the proof.

## Acceptance criteria

- [x] `sync` with no flag produces exactly the tree it produces today, and `--claude` is the same as no flag.
- [x] `sync --pi` writes the `.pi/` copy of the bundle without test files, with `VERSION`, and `--claude --pi` writes both hosts; a `--pi`-only run writes nothing under `.claude/`.
- [x] No `.claude/` string remains in a `.pi/` copy, asserted by a test; the `.claude/` copy and the source tree are unchanged by the rewrite.
- [x] A user file in `.pi/` and the consumer's `AGENTS.md` and `CLAUDE.md` survive `sync --pi` unchanged, and a second run with the same tag changes nothing.
- [x] An unknown flag exits with an error naming the valid flags and writes nothing.
- [x] `sync --pi` writes seedling's rules, with pi paths and generated from the same source as the Claude and Copilot files, to the seedling-owned file pi appends to its system prompt.
- [x] The session id resolves from `SEED_SESSION_ID` first, then the Claude session variables, then a payload `session_id`; `seed.mjs start` and `seed.mjs close` use it, and two ids give two separate claims.
- [x] `implement`, `review`, `spike`, `research` and `explore` say to delegate where the host has subagents and otherwise do the work inline in sequence, and `review` runs its four axes sequentially in that case.
- [x] `npm run lint` and `npm run test:scripts` pass.

## Built

- `scripts/lib/subagent-fallback-presence.test.mjs` — maintainer-side presence test beside its sibling presence tests in `scripts/lib/`; listed in `MANIFEST.exclude` because a consumer may edit the references it reads.
- Entry points: `seedling sync [--claude] [--pi]` (`bin/seedling.mjs`), `sync({ hosts })` and `parseHostFlags` in `bin/sync.mjs`. The `HOSTS` table there holds each host's bundle path, rules path, hook-block flag and `rewrites`, applied at the copy boundary by `withRewrites`.
- Entry point: `resolveSessionId(env, payloadSessionId)` in `.claude/skills/seed/scripts/tracker/session/session.mjs`, called by `seed.mjs start`, `seed.mjs close` and the hook dispatcher.
- Seams: the installer against a scratch directory per flag combination (`bin/sync.test.mjs`); two `SEED_SESSION_ID` values holding two claims (`batch-ritual.test.mjs`) and a hook reading that id (`dispatch.test.mjs`).
- Placement: the pi rules file is `.pi/APPEND_SYSTEM.md`, rendered by `renderRules` (renamed from `renderClaudeRules`) and rewritten, so it shares its source with the Claude file. A `--pi`-only install points the `CONTEXT.md` stub at the pi bundle path.
- Placement: `hooks/hook.mjs` and `instructions/rules.mjs` hold the bundle and rules paths as single literals so the rewrite reaches them. `resolveSessionIdFrom` is gone; `dispatch.mjs` calls `resolveSessionId` directly.
- Left for #02 and #03: the pi copy names the hook registration by role ("the host's hook registration") where the Claude copy names `.claude/settings.json`; #02 knows where the shim lives and #03 rewrites the prose.

## Comments

The session id resolves from `SEED_SESSION_ID` first, then a hook payload's `session_id`, then `CLAUDE_CODE_SESSION_ID` and `CLAUDE_SESSION_ID`, then `'local'`. The criterion lists the Claude variables before the payload. A payload ahead of the Claude variables keeps the dispatcher's recorded-payload tests as they are (spec, seam 2) and keeps Claude Code's behaviour unchanged (story 38): the quality gate runs those tests inside a Claude session, so an inherited `CLAUDE_CODE_SESSION_ID` outranked the test payload and broke `ritual.test.mjs`. `seed.mjs start` and `seed.mjs close` see no payload, so for them the order is exactly as the criterion states. The spec's Implementation Decisions and story text still carry the earlier order.

`.pi/APPEND_SYSTEM.md` is written whole, as the spec's "seedling-owned append file" says. A consumer's own file at that path is replaced on `sync --pi`.
