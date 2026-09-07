---
Title: Merge autonomous into orchestrate and give it architectural oversight
Status: resolved
Blocked by: none
---

Type: grilling

## Question

Should `skills/autonomous` be folded into `/orchestrate` as a second entry mode, and where in the pipeline does the decision "where does this feature live, and does it get its own module" get made?

Two strands, one conversation: the placement sections only earn their place once orchestrate is the single entry point that reads them.

## Background

`skills/autonomous` was tested end to end. It planned fine (explore, spec draft, ticket split via sub-agents) and then stalled: its Phase 4 is one line that invokes `/orchestrate`, which carries `disable-model-invocation: true` and so cannot be called by a skill. Everything before Phase 4 duplicates `/explore-spec` plus `/to-tickets`, so with the handoff broken the skill delivers nothing a user could not get from two existing commands.

A second overlap would show even with a working handoff: both skills hold one human gate before code is written. Autonomous asks "Should I start implementation?", then orchestrate re-briefs from the spec, shows its sizing table, and asks "Should I start the orchestration?". Same question twice.

The two skills do not differ in autonomy. Both have exactly one gate. They differ in starting point: a spec path with tickets on disk, or a sentence with nothing on disk. Argument shape can pick the mode with no flag: a path to a `spec.md` under `.seed/` means batch mode, anything else is an idea. The existing "if a spec exists, jump ahead" logic becomes the resume path for both. Triggering is not a concern because orchestrate is user-invoked only.

## Placement gap

`/to-spec` has a seam step: sketch the seams you will test at, prefer existing ones, propose new ones as high as possible, confirm with the user. `/implement` builds at those pre-agreed seams. That answers a testing question. Nothing in the chain asks the placement question.

Observed in a consumer project: a word-highlight feature spanning several files, fully tested, all green, and every file landed in the generic `lib` folder beside unrelated code. What should have existed is a `word-highlight` module with one entry point and everything else internal. `/codebase-design` has the vocabulary for exactly this (depth, locality, seam vs interface) but no step makes anyone read it at the moment the choice is made.

Why the sub-agent does this: a ticket says "add the tokenizer" and "add the matcher". Each is a small delta, and the path of least resistance for a small delta is the nearest folder that already holds similar files. Nobody decided the feature is a module, so no single ticket had the standing to create one. What falls between tickets does not happen.

The `/explore-spec` template, which an idea-entry mode would use, has only "modules to build or modify" under Implementation Decisions. No seam section and no placement section.

## To grill (merge)

- One skill with two modes, or keep two skills and fix the handoff by reading orchestrate's loop instead of invoking it?
- Where do the planning phases live so batch-mode readers do not wade through them? Likely `skills/orchestrate/references/planning.md`.
- What the single gate shows: plan, sizes, seams, placement, open questions with defaults.
- Does idea mode create the worktree itself, or alert the user as autonomous does today?
- Does silence on an open question mean consent to the stated default?
- Does orchestrate keep `disable-model-invocation: true`?
- Idea mode drafts without an interview. Is that a different product from `/explore-spec`'s co-authoring round, and does it stay so?
- The autonomous skill carries "Delivering work" and "Formatting" boilerplate that is system-prompt material. Drop it.
- `docs/WORKFLOW.md` describes orchestrate in the implement phase. Idea mode needs a sentence there.

## To grill (placement)

- Placement belongs in the spec before the ticket split, since tracer-bullet slices cut across seams and need to know where the layers meet. Confirm.
- Proposed spec section beside Seams: **Home** (directory or package the feature owns, new or extended), **Interface** (the one or two things callers import), **Convention it follows** (whether the repo groups by feature or by kind, found during exploration).
- The spec-drafting agent reads `/codebase-design` before writing and answers "does this deserve to be a deep module, and where?"
- The explore agent reports how the repo already groups code, so the placement question has ground to stand on.
- Does the placement go in the handoff packet or in each ticket? Proposal: packet, regenerated per run from the current spec, so it cannot go stale.
- Define orchestrate's architectural stop-gate as "adds or moves a seam not in the spec". A sub-agent that halts there gets the spec amended, then the run resumes.
- The final Standards review checks the diff against the declared home: any file created outside it is a finding.
- Does `/to-spec` gain the same section, so the interview path and the idea path produce the same spec shape?

## Outcome

A decision on the merge and on where placement reasoning sits and who carries it. If yes: a spec under a new feature slug covering the merged skill, the spec-template sections, and orchestrate's stop-gate definition. Otherwise a wontfix.

## Answer

Grilled on 2026-09-07. Outcome: yes to the merge, and placement is decided in the spec before the ticket split. Every decision and its reasoning is recorded in `.seed/issues/architecture-aware-orchestrate/spec.md`; the work is split into five tickets under that feature.

In one line each: one skill with two entry modes picked by argument shape; idea mode is interview-free with one gate where silence takes the default; both modes create the worktree; Placement (Home, Interface, Convention) joins Seams in both spec templates; `/implement` reads both by rule; three named architectural triggers with a per-run autonomy dial; Architecture is an opt-in `/code-review` axis that orchestrate runs once when a run completes the feature; findings route through `/fix`; `autonomous` is deleted.
