---
Title: Implement reads the spec and names its architectural stops
Status: ready-for-agent
Blocked by: 01
---

## What to build

A manual `/implement` session knows where the feature lives without anyone briefing it. After `seed:start`, the skill reads the parent spec's Seams and Placement sections before writing anything; the spec path is derivable from the ticket's own location. A ticket-only session, the case that produced the word-highlight scatter, now sees the same baseline an orchestrated one does.

The three architectural triggers get names in the skill: creating a file outside the declared home, adding or moving a seam the spec doesn't list, introducing a module the spec didn't name. In a manual session each is a question to the user, not a choice to make. A spec without a Placement section is noted and the session continues; migrating old specs is out of scope.

Spec: "Implement reads the spec by rule" and "The architectural stop-gate has three named triggers".

## Acceptance criteria

- [ ] `/implement` reads the parent spec's Seams and Placement after claiming, before any edit, and says how it derives the spec path from the ticket
- [ ] The three triggers are named in `/implement` and each is treated as a question to the user
- [ ] A spec without Placement produces a note, not a failure
- [ ] `.claude/skills/` mirrors the change; format, lint, contract check, and `test:scripts` pass
