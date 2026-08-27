---
Title: Write-seam nudges in implement and fix
Status: ready-for-agent
Blocked by: 12
---

## What to build

The one-sentence skill-instruction additions that nudge an agent to weigh recording a lesson at the two close-out seams — `/implement`'s close-out step (before `seed:close`) and `/fix`'s step 6 (before its commit). A judgment call belongs in skill instructions, not a hook; there is no unattended auto-append at any seam.

This ticket edits existing skills' instruction text rather than creating a skill, so the skill-creator workflow does not apply here.

The exact sentences were settled in wayfinder ticket 08's resolved answer:

`skills/implement/SKILL.md`, inserted before the "Close out by running `seed:close`" line:

> Before closing, weigh whether this ticket left a lesson worth keeping — the #03 test: costly, non-derivable, actionable, recurring. A repo-wide fact belongs in `CONTEXT.md`, a hard decision in an ADR; a granular trap, dead-end, gotcha, or recipe from this ticket's own execution is `/remember`'s job instead.

`skills/fix/SKILL.md`, inserted before "Then commit per the step-2 route" in step 6:

> A root-cause trace is exactly the kind of dead-end or gotcha memory exists for — weigh the same #03 test before committing, and `/remember` it if it clears the bar.

Both stay one sentence per seam, reuse the #03 test as a leading word instead of restating its criteria, and route non-memory content (`CONTEXT.md`/ADR) inline so the nudge doesn't become a dumping ground. `/orchestrate` needs no separate wiring — it drives every ticket through `/implement` and every finding through `/fix`, so both nudges are inherited for free.

Demoable/verifiable by reading the skill files — no automated harness for skill-instruction wiring exists in this repo, matching how hook wiring itself is verified.

## Acceptance criteria

- [ ] `skills/implement/SKILL.md` carries the first nudge sentence at its close-out step, placed immediately before the `seed:close` instruction
- [ ] `skills/fix/SKILL.md` carries the second nudge sentence in step 6, placed immediately before its commit instruction
- [ ] The inserted text matches wayfinder ticket 08's resolved answer verbatim
- [ ] No other seam gains a nudge and no hook-based auto-append is introduced
- [ ] `npm run format` and `npm run lint` pass

## Blocked by

- 12 — The remember write path (the nudge points at `/remember`, which has to exist to point at).
