---
Title: Teach /remember to route essay-shaped lessons to docs
Status: superseded
Blocked by: 22 - Cap the length of a memory entry's content
---

## What to build

`skills/remember/SKILL.md` step 1 routes durable repo-wide facts to `CONTEXT.md` and hard
decisions to ADRs, but has no test for the third mis-route: a lesson whose body is
documentation-shaped. Entry `c652928e-5650-41f9-9193-87bfec597510` is the specimen — its grep
checklist and worked examples are exactly the content that lives well as a skill rule (it in fact
exists as clean-english rule 13), while the memory should have been one line pointing there.

Ticket 22 makes the script refuse oversized entries; this ticket makes the skill catch the
mis-route earlier, at the judgment step, so authors compress or relocate before ever hitting the
refusal.

- Step 1 (capture-worthiness / routing) gains the test: **if the lesson needs worked examples, a
  checklist, or discriminating criteria to be actionable, it's a doc or skill, not a memory —
  write it there and log a one-line lesson that points at it.**
- Step 3 (phrasing) states the expected size — trigger → lesson → correction in about three
  sentences — and names the cap the backing script enforces, so the constraint is visible where
  the entry is written, not only in the refusal.

## Acceptance criteria

- [ ] Step 1 of `skills/remember/SKILL.md` carries the essays-are-docs routing test alongside the
      existing `CONTEXT.md` and ADR routes.
- [ ] Step 3 states the expected size and names the script-enforced cap from ticket 22.
- [ ] `docs/agents/memory.md` "Writing: `/remember`" reflects that the skill owns this routing
      judgment, consistent with the split it already describes (skill owns judgment, script
      enforces).

## Comments

Superseded by `lesson-curation/02`: its writing rules in `/seed remember` step 3 carry the
essays-are-docs route, and step 3 already states the content cap.
