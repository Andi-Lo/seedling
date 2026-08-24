---
Title: Align the workflow tutorial with the skill flow and branching model
Status: done
Blocked by: none
---

## What to build

Ticket 12 delivered `docs/WORKFLOW.md`, and review against the shipped skill set found it describing the pipeline from outside the skills that actually run it. Concretely: the grill phase named no output, when `/grill-with-docs` → `/to-spec` defines one precisely; `seed:close` had a headed section but `seed:start` didn't; the tickets phase never said tickets are born on master with implementation branching out from there; and context handling — the one-unbroken-window rule for grill → tickets, the fresh-window-per-implement rule, phase boundaries — was absent entirely, though `ask-matt` treats it as part of the flow's definition.

Rework the tutorial so each phase names the skill that drives it and the artifact it produces, the two ritual commands get symmetric treatment, the branching model is stated and drawn (tickets on master, one branch per ticket, findings as the exception born on a branch), and context handling gets its own section grounded in the smart-zone reasoning from `skills/ask-matt/PHASE-BOUNDARIES.md`.

## Acceptance criteria

- [x] Each phase names the skill that drives it and the artifact it hands to the next phase
- [x] `seed:start` and `seed:close` have symmetric headed sections
- [x] The branching model is stated and diagrammed: tickets born on master, branch per ticket, findings tickets as the exception
- [x] A context-handling section covers the unbroken grill → tickets window, the fresh window per implement, and points at the phase-boundary tree
- [x] The when-to-reach-for table covers the skills, not only the npm commands
- [x] `npm run format` and `npm run lint` pass

## Comments

Found by the user reviewing ticket 12's deliverable after it closed — recorded here rather than amended there, per the findings rule.
