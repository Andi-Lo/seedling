---
Title: Cap the length of a memory entry's content
Status: ready-for-agent
Blocked by: none
---

## What to build

Nothing in the pipeline bounds a record's `content`, so an agent flush with session context can
write an essay: entry `c652928e-5650-41f9-9193-87bfec597510` is ~1,900 characters of narration —
a grep checklist and two worked examples — whose actionable core (trigger → lesson → correction)
fits in ~330. Every digest that surfaces such an entry pays for it, and a repo-global (`*`) one
charges every ticket's digest forever.

The rule: **`content` is capped at 600 characters**, enforced in the shared schema check in
`seed-memory-validate.mjs`, so `seed:remember` and the `Stop` gate share one rule — the same
single-module pattern the secret guardrail uses. Length is a routing signal: an entry that can't
fit the cap isn't an over-long memory, it's a mis-routed document. That's why there is no escape
hatch — unlike the secret guardrail, length has no false positives.

Decisions:

- The cap applies to `content` wherever the field is legal — lesson types and `supersede` alike.
  `tombstone` has no `content` and is untouched.
- The refusal message routes instead of just refusing: it names the cap and the measured length,
  and offers the two exits — compress to trigger → lesson → correction, or move the body to
  CONTEXT.md / an ADR / a skill / a doc and log a one-line lesson that points at it.
- Committed lines stay immune, the same way they do for a tightened secret detector: the `Stop`
  gate validates only lines newly appended since HEAD (multiset diff), so a pre-cap line in the
  log — including in consumer repos — never starts failing every turn. Pinned by a test rather
  than assumed.

## Acceptance criteria

- [ ] `seed-memory-validate.mjs` rejects a record whose `content` exceeds 600 characters, with a
      reason naming the cap, the measured length, and both exits (compress, or relocate the body
      and log a one-line pointer).
- [ ] The cap covers every type that carries `content` (lessons and `supersede`); `tombstone`
      validates unchanged.
- [ ] `seed:remember` refuses an over-cap entry before anything touches disk — nothing reaches
      the log.
- [ ] An over-cap line already committed in HEAD passes the `Stop`-gate validator; a test in
      `seed-validate-memory`'s coverage pins the grandfathering.
- [ ] Tests in `seed-memory-validate.test.mjs` cover exactly-at-cap (accepted), over-cap
      (rejected), and the `tombstone` exemption.
- [ ] `docs/agents/memory.md` "Schema" states the cap and the routing story behind it.
