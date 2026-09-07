---
Title: Merge autonomous into orchestrate as an idea-entry mode
Status: needs-triage
Blocked by: none
---

Type: grilling

## Question

Should `skills/autonomous` be folded into `/orchestrate` as a second entry mode, and if so, what does the single skill look like?

## Background

`skills/autonomous` was tested end to end. It planned fine (explore, spec draft, ticket split via sub-agents) and then stalled: its Phase 4 is one line that invokes `/orchestrate`, which carries `disable-model-invocation: true` and so cannot be called by a skill. Everything before Phase 4 duplicates `/explore-spec` plus `/to-tickets`, so with the handoff broken the skill delivers nothing a user could not get from two existing commands.

A second overlap would show even with a working handoff: both skills hold one human gate before code is written. Autonomous asks "Should I start implementation?", then orchestrate re-briefs from the spec, shows its sizing table, and asks "Should I start the orchestration?". Same question twice.

The two skills do not differ in autonomy. Both have exactly one gate. They differ in starting point: a spec path with tickets on disk, or a sentence with nothing on disk. Argument shape can pick the mode with no flag: a path to a `spec.md` under `.seed/` means batch mode, anything else is an idea. The existing "if a spec exists, jump ahead" logic becomes the resume path for both. Triggering is not a concern because orchestrate is user-invoked only.

## To grill

- One skill with two modes, or keep two skills and fix the handoff by reading orchestrate's loop instead of invoking it?
- Where do the planning phases live so batch-mode readers do not wade through them? Likely `skills/orchestrate/references/planning.md`.
- What the single gate shows: plan, sizes, seams, placement (see ticket 07), open questions with defaults.
- Does idea mode create the worktree itself, or alert the user as autonomous does today?
- Does silence on an open question mean consent to the stated default?
- Does orchestrate keep `disable-model-invocation: true`?
- Idea mode drafts without an interview. Is that a different product from `/explore-spec`'s co-authoring round, and does it stay so?
- The autonomous skill carries "Delivering work" and "Formatting" boilerplate that is system-prompt material. Drop it.
- `docs/WORKFLOW.md` describes orchestrate in the implement phase. Idea mode needs a sentence there.

## Outcome

A decision on the merge and, if yes, a spec under a new feature slug. Related: ticket 07 (placement), which only earns its place once orchestrate is the single entry point that reads the spec sections it introduces.
