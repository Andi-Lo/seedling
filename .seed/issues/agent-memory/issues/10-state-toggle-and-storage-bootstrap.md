---
Title: State toggle and storage bootstrap
Status: ready-for-agent
Blocked by: none
---

## What to build

The memory feature's storage skeleton and its four-state lifecycle, end to end: the `.seed/memory/` layout exists; `.gitattributes` carries the glob-scoped `union` entry (`.seed/memory/*.jsonl merge=union`, matching the style of the existing `INDEX.md` line); a committed marker `.seed/memory/state.json` (`{"state": "<inactive|active|paused|local>"}`) records the chosen state and is always committed regardless of its value; and `seed-memory-state.mjs` (`npm run seed:memory-state -- <state>`) implements the full transition table from [spec.md](../spec.md), including the guarded `local → active` refusal. The feature ships **inactive by default** — nothing turns memory on automatically.

Demoable: toggle through every state by hand and see the right file/marker/gitignore effects each time.

Transition semantics (settled in the spec, from wayfinder ticket 09):

- `active → paused` and back: log file untouched — still committed, appends just stop being accepted.
- `active → local`: untrack the log (`git rm --cached`) without deleting its bytes, and add the ignore entry.
- `active`/`paused` → `inactive`: log stays committed and frozen — no deletion, no archiving.
- `local → active`: refused by default unless an explicit override is passed, since it changes the sharing assumption content was written under.
- No downgrade out of `active`/`inactive` ever silently deletes history.

The state-transition planning logic (given current/target state, return what to write/untrack) is a pure module in `.seed/scripts/lib/`, mirroring the existing `seed-tracker.mjs`/`seed-git.mjs`/`seed-session.mjs` split; `seed-memory-state.mjs` stays a thin I/O shim around it, following the existing `seed-<verb>.mjs` / `seed:<verb>` naming.

## Acceptance criteria

- [ ] `.seed/memory/state.json` exists, is committed, and defaults to `inactive`
- [ ] `.gitattributes` carries `.seed/memory/*.jsonl merge=union` (glob-scoped, not one filename)
- [ ] `npm run seed:memory-state -- <state>` performs every transition per the table above, and no transition requires hand-editing `.gitignore`, `.gitattributes`, or the state file separately
- [ ] `local → active` is refused without an explicit override flag
- [ ] The state-transition planning logic is a pure module in `.seed/scripts/lib/` with `node:test`/`assert/strict` coverage of every transition in the table, including the guarded `local → active` refusal and its override — the CLI wrapper is verified manually, not unit-tested
- [ ] Toggling through every state by hand shows the correct file/marker/gitignore effects each time
- [ ] `npm run format`, `npm run lint`, and `npm run test:scripts` pass

## Blocked by

- None — can start immediately.
