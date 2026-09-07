---
Title: Orchestrate gains idea mode and one gate
Status: ready-for-agent
Blocked by: 01
---

## What to build

`/orchestrate <idea>` takes a sentence and reaches a briefed plan without an interview. Argument shape picks the mode: a path resolving to a `spec.md` under `.seed/issues/` is batch mode, unchanged; anything else is an idea. Idea mode runs the three planning phases (explore, spec draft, ticket split, each a sub-agent) from a disclosed reference file, commits spec and tickets to the default branch, then falls into the existing briefing. A spec that already exists for the idea's slug skips the phases it already covers; that is the resume path for both modes.

Either mode creates a worktree when not already in one, under the repo's `claude/<slug>` convention, before claiming anything. One gate replaces the two the user hit before: what exploration found, the recommended approach, the ticket table with sizes, the Seams and Placement sections, open questions with defaults, and anticipated stop-gates. Silence on an open question means its default, the gate says so, and the completion report lists the defaults taken. `disable-model-invocation: true` stays.

The `autonomous` skill is deleted. Its "Delivering work" and "Formatting" boilerplate is not carried over. `docs/WORKFLOW.md`'s orchestrate paragraph gains a sentence on the idea entry point.

Spec: "One skill, two entry modes", "Idea mode is interview-free", "One gate", "Worktree", "Delete `autonomous`".

## Acceptance criteria

- [ ] `/orchestrate <idea>` runs explore, spec draft, and ticket split via sub-agents, commits them to the default branch, and stops at one gate; `/orchestrate <spec-path>` behaves as before
- [ ] The planning phases live in a reference file under the skill, not in the always-loaded body
- [ ] Either mode creates a worktree when run outside one
- [ ] The gate shows plan, sizes, Seams, Placement, open questions with defaults, and states that silence takes the default; the completion report lists defaults taken
- [ ] `skills/autonomous/` and its mirror are removed; the skill-set contract check passes
- [ ] `docs/WORKFLOW.md` mentions the idea entry point; format, lint, contract check, and `test:scripts` pass
