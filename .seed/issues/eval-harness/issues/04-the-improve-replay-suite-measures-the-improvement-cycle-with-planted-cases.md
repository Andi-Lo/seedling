---
Title: The improve-replay suite measures the improvement cycle with planted cases
Status: ready-for-agent
Blocked by: 03, the redesigned improvement cycle, since `/seed improve` lives only on the tag `improvement-cycle-v1` until its fresh spec is built
---

## What to build

The suite that measures `/seed improve` against expected outcomes, and against itself across revisions.

Delivers Behaviour 20 in full, and Behaviour 19 in part (the `improve-replay` suite).

Implementation Decisions: Fixture builders.

Findings from cutting:

- `improvement-cycle` #04's fixture script becomes this suite's fixture builder. The readout beside it records three fixture faults that made its first pass unfair, and the builder must keep their fixes:
  - a replayed tree must hold no commit or tag from after its date;
  - the Control case names a lesson from seedling's own log;
  - no fixture may name a case's own records in a spec the run can read, since a mention makes the cycle skip a candidate.
- A case's expected route follows the readout's Expected column. That column describes the cycle; the agent under test never sees it.
- The Trigger case stays out of this suite. It needs the `claude` CLI signed in, which the saved Workflow does not use.
- #04's open recommendation, to re-evaluate after its 03 changes, becomes a run of this suite that compares the 03 text before and after those changes. This Issue makes that run possible. Deciding #04 and #05 stays with `improvement-cycle`.

## Acceptance criteria

- [ ] The `improve-replay` suite builds one template repository per case through its fixture builder, and each run works in its own copy.
- [ ] The builder keeps #04's three fixture fixes, each pinned by a test.
- [ ] The suite holds #04's Defect, Guard, Several and Control cases, each with its expected route.
- [ ] The suite holds at least one planted proposal the skeptic must reject, and at least one lesson that works as a lesson and must get no proposal.
- [ ] `report` for this suite states the skeptic's rejection rate and the cycle's false-proposal rate.
- [ ] One run of the suite has a report.
