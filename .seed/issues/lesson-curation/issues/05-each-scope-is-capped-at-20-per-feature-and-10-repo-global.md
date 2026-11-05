---
Title: Each scope is capped at 20 per feature and 10 repo-global
Status: wontfix
Blocked by: 04
---

## What to build

The cap half of the spec's "Ranking and the cap" (user stories 23 and 24): a bound on what any digest shows, enforced where lessons are written.

What the spec does not say:

- **A log already over a cap stays readable and valid.** The refusal fires only on a new lesson; Issue 06's Curate step trims existing scopes. Seedling's and velato's logs are under both caps today.

## Acceptance criteria

- [ ] The caps are constants beside the content cap: 20 live lessons per feature and 10 repo-global, with a feature-less lesson counted as repo-global.
- [ ] `seed.mjs remember` refuses a new lesson into a full scope and names the weakest lesson with its evidence and the two ways out: retire it with a tombstone, or drop the new lesson.
- [ ] A supersede into a full scope is accepted, and a tombstone frees a slot.
- [ ] `seed.mjs lessons` shows each scope's count against its cap.
- [ ] `/seed remember` step 3 states both caps; the parity test fails when the doc and the constants disagree; the memory harness doc points at step 3 instead of restating the numbers.
- [ ] Integration tests cover the refusal, the accepted supersede, and the freed slot.

## Comments

Closed wontfix with the scope cut that Issue 01 records: seedling's and velato's logs sit under both caps, so a cap solves a problem no log has yet. Revisit when `seed.mjs lessons` shows a scope crowding its digest.
