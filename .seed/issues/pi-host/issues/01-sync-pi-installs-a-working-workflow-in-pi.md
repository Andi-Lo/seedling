---
Title: sync --pi installs a working workflow in pi
Status: ready-for-agent
Blocked by: none
---

## What to build

The installer takes host flags and, with `--pi`, writes a working copy of the **Seed bundle** into `.pi/`. Afterwards `/skill:seed <command>` runs the workflow in pi, and two pi sessions hold separate claims. The slice delivers the spec's Syncing a host, The pi copy of the bundle, Session identity, and the always-on rules and no-subagent stories (1–15, 18, 19, 34–40, 43), at seam 1, and the Implementation Decisions on flags, the prefix rewrite, the append file, `SEED_SESSION_ID` and subagent wording.

Order inside the slice: the flags first, with `--claude` byte-identical to today's output, so the existing installer tests prove the default is unchanged; then the `.pi/` copy and its rewrite; then the rules in the append file; then `SEED_SESSION_ID`; then the conditional subagent wording in the references that delegate.

The spec's three pi assumptions (alias, Bash environment, plain `.mjs`) do not touch this ticket. It needs no pi session to verify: the installer's scratch-directory tests are the proof.

## Acceptance criteria

- [ ] `sync` with no flag produces exactly the tree it produces today, and `--claude` is the same as no flag.
- [ ] `sync --pi` writes the `.pi/` copy of the bundle without test files, with `VERSION`, and `--claude --pi` writes both hosts; a `--pi`-only run writes nothing under `.claude/`.
- [ ] No `.claude/` string remains in a `.pi/` copy, asserted by a test; the `.claude/` copy and the source tree are unchanged by the rewrite.
- [ ] A user file in `.pi/` and the consumer's `AGENTS.md` and `CLAUDE.md` survive `sync --pi` unchanged, and a second run with the same tag changes nothing.
- [ ] An unknown flag exits with an error naming the valid flags and writes nothing.
- [ ] `sync --pi` writes seedling's rules, with pi paths and generated from the same source as the Claude and Copilot files, to the seedling-owned file pi appends to its system prompt.
- [ ] The session id resolves from `SEED_SESSION_ID` first, then the Claude session variables, then a payload `session_id`; `seed.mjs start` and `seed.mjs close` use it, and two ids give two separate claims.
- [ ] `implement`, `review`, `spike`, `research` and `explore` say to delegate where the host has subagents and otherwise do the work inline in sequence, and `review` runs its four axes sequentially in that case.
- [ ] `npm run lint` and `npm run test:scripts` pass.
