---
Title: A spec lists each behaviour once, numbered, in place of user stories
Status: done
Blocked by: none
---

## What to build

`reference/spec.md` asks for "a LONG, numbered list of user stories" that is "extremely extensive", beside an Implementation Decisions section that states the same rules. `reference/explore.md` repeats the instruction in its spec draft template. A spec therefore states each rule twice, and the two statements drift.

- Across the 17 specs that carry stories, the list is a median 31% of the spec's words, from 11% to 46%.
- 23 of 215 Issues cite stories, always by number ("user stories 6–10"), and none quotes a story's text. `/seed tickets` uses the number; nothing uses the "As a …, I want …" frame.
- In `improvement-cycle`'s draft, 51 of 56 stories restated a decision, and two of a skeptic's 17 findings were a story contradicting a decision (`.seed/issues/improvement-cycle/research/01-skeptic-trial.md`).

So:

- The spec template's User Stories section becomes **Behaviours**: a numbered list, one checkable rule per line, each stated once, with a reason only where it is not obvious.
- A completeness test replaces "LONG" and "extremely extensive" as the list's bar.
- Implementation Decisions say how the Behaviours are built and restate none. Evidence goes to a research file or an ADR, and the spec cites it.
- `/seed tickets` cites Behaviours by number, and every Behaviour is delivered by a ticket and checked by one of its acceptance criteria.
- A spec written with User Stories keeps them; a ticket cites those by story number.

## Acceptance criteria

- [x] `reference/spec.md`'s template has a Behaviours section in place of User Stories: numbered, one checkable rule per line, a reason only where it is not obvious, and a completeness test in place of "LONG" and "extremely extensive".
- [x] `reference/spec.md`'s Implementation Decisions say how the Behaviours are built and restate none, and send evidence to a research file or an ADR.
- [x] `reference/explore.md`'s spec draft template carries the same Behaviours section and still allows thin coverage where an Open Question gates it.
- [x] `reference/tickets.md` has a ticket cite Behaviours by number, requires every Behaviour to be delivered by a ticket and checked by an acceptance criterion, and says a spec with User Stories is cited by story number.
- [x] No reference under `.claude/skills/seed/` asks for user stories, and `seed.mjs check-bundle` and `npm run lint` pass.

## Built

- `reference/spec.md`'s template lists **Behaviours**: numbered, one rule a reviewer can check per line, stated once, with a reason only where a reader would not guess it. The list is complete when every checkable behaviour has a line, and it grows at the end once tickets cite its numbers.
- Its Implementation Decisions say how the Behaviours are built and restate none, and its Further Notes send evidence to a research file or an ADR.
- `reference/explore.md`'s spec draft template carries the same Behaviours section and the same rule for Implementation Decisions.
- `reference/tickets.md` covers the spec's Behaviours: a ticket delivers each one and an acceptance criterion checks it, a split names its parts, and the quiz shows the numbers. A ticket's What to build cites Behaviours by number, or story numbers for a spec written with User Stories.
- No test changed: no script reads the section's name, and `implement-batch-presence.test.mjs` passes as it stands.

Lesson 6caa61d5 applied: the worktree started from `origin/master`, two commits behind local `master`, and `git merge --ff-only master` brought it level before the claim.
