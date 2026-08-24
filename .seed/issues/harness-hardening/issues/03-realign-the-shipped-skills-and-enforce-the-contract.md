---
Title: Realign the shipped skills and enforce the contract
Status: ready-for-agent
Blocked by: 02
---

## What to build

The Skills now shipped by the harness describe a tracker layout this repo doesn't use. The ticket-publishing Skill writes to a directory that was renamed long ago, and the review Skill hunts for a spec in three locations, none of which is where specs actually live — so its spec-comparison axis silently reports "no spec available" on every review run in a seedling repo and degrades to a standards-only review without saying so.

After this ticket the harness-coupled Skills agree with the harness, and a gate keeps them agreeing. Realign them to the real conventions, and have them **defer to the tracker documentation** rather than restating a layout inline — a Skill that inlines the layout is a second description that can drift from the first, which is how this happened. The wayfinding Skill already uses this deferral pattern and is the model to follow.

Then make it permanent with a contract test in the turn-ending gate, alongside lint and the existing validators. It should fail on the three things that actually went wrong here: a referenced path that doesn't exist in the repo, a status value outside the tracker's vocabulary, and a `/skill` reference that doesn't resolve to a shipped Skill. That last check is cheap and was written ad hoc during the grilling session that produced this spec — it found three dangling references in about twenty lines.

Only Skills that reference something seedling defines can go stale this way; the rest ship but have no contract to violate. `CONTEXT.md` has the distinction under **Harness-coupled Skill**.

An existing ticket covers a subset of this work and should be marked superseded rather than left to be done twice: `scaffold-alignment/04`. Its own body notes it was deferred pending exactly this migration.

## Acceptance criteria

- [ ] No shipped Skill references the pre-rename tracker directory
- [ ] The review Skill locates a spec where specs actually live, so its spec axis runs instead of silently skipping
- [ ] Harness-coupled Skills defer to the tracker documentation for layout rather than restating it inline
- [ ] The turn-ending gate fails when a shipped Skill references a path that doesn't exist
- [ ] The turn-ending gate fails when a shipped Skill uses a status value outside the tracker vocabulary
- [ ] The turn-ending gate fails when a shipped Skill references a `/skill` that isn't in the shipped set
- [ ] The contract test passes against the Skill set as shipped, and its failure modes are covered by tests
- [ ] `scaffold-alignment/04` is marked superseded with a pointer to this ticket
- [ ] `npm run format` and `npm run lint` pass
