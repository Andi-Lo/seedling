---
Title: seed remember caps an entry's content length
Status: ready-for-agent
Blocked by: none
---

## What to build

Agents write memory entries as essays. The 18 entries in seedling's own log have a median
`content` of about 1,400 characters and a maximum of about 2,100, and every one of them is printed
in full in each `seed:start` digest that matches its feature, and repo-global ones in every digest.
Nothing bounds an entry today: `remember.md` asks for "trigger → lesson → correction" but sets no
size, and `seed.mjs remember` checks only shape and secrets. The Lesson sweep
(`agent-memory/24`) gives agents a routine moment to write, so the volume will grow.

The fix has two halves, because guidance alone gets ignored and a cap alone gives no target:

- **A hard cap in the write path.** `seed.mjs remember` refuses a lesson or `supersede` record
  whose `content` exceeds a fixed limit, before anything touches disk, with a message that names
  the limit, the entry's length, and the shape to cut it to. The limit is a single constant beside
  the schema check in `.claude/skills/seed/scripts/memory/log/log-validation.mjs`; 400 characters
  is the starting value.
- **Guidance with the same number.** `/seed remember` step 3 asks for one sentence each for
  trigger, lesson and correction, names the limit, and shows one short example. Detail that does
  not fit belongs in the commit, the Issue, `CONTEXT.md` or an ADR, which the entry may point to
  by path.

Existing lines stay as written: `validate-memory` checks only newly appended lines, and the cap
applies on write. Condensing old entries is a separate decision, made through `supersede`.

## Acceptance criteria

- [ ] `seed.mjs remember` refuses a lesson or `supersede` record whose `content` is longer than the limit, writes nothing, and its message names the limit and the entry's length.
- [ ] An entry at or under the limit is written as before; a `tombstone`'s optional `reason` is not capped.
- [ ] The limit is one exported constant, and `validate-memory` applies the same check to newly appended lines, so a hand-appended long line fails the gate.
- [ ] `/seed remember` step 3 asks for one sentence each for trigger, lesson and correction, states the limit, and gives one example within it.
- [ ] `.claude/skills/seed/docs/memory.md` "Schema" names the limit.
