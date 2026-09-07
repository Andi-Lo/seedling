---
State: effort
---

## Problem Statement

Two gaps, found together while testing the `autonomous` **Skill**.

The first is a stalled skill. `autonomous` plans a feature from a sentence (explore, spec draft, ticket split, all via sub-agents) and then invokes `/orchestrate` for implementation. `/orchestrate` carries `disable-model-invocation: true`, so the call fails and the skill stops after planning. Everything before that point duplicates `/explore-spec` plus `/to-tickets`. Even with a working handoff the user would answer the same gate twice, once in `autonomous` and once in `/orchestrate`'s own confirmation.

The second is a reasoning gap the whole pipeline shares. `/to-spec` asks where the feature will be _tested_ (its seams) and `/implement` builds at those seams. Nothing asks where the feature _lives_. A consumer project recently shipped a multi-file word-highlight feature, fully tested and green, with every file dropped into the generic `lib` folder beside unrelated code, when it should have been a `word-highlight` module with one entry point. No ticket had the standing to create the module, because no step ever decided there should be one. `/codebase-design` holds the vocabulary for this decision (depth, locality, seam versus interface) but nothing in the chain makes an agent read it at the moment the choice is made.

## Solution

One `/orchestrate` skill with two entry modes chosen by argument shape, and architecture built into the pipeline the way a colleague's review would consider it: decided in the spec before the ticket split, read by every implementer, guarded by a named stop-gate during the run, and reviewed once at feature end.

## User Stories

1. As a developer with a feature idea and no spec, I want to hand `/orchestrate` a sentence and get to a briefed plan without an interview, so that the whole arc runs from one command.
2. As a developer with a spec and tickets on disk, I want `/orchestrate <spec-path>` to behave exactly as it does today, so that the merge costs me nothing.
3. As the person at the gate, I want one checkpoint that shows the plan, ticket sizes, seams, placement, and open questions with defaults, so that I decide once with the whole picture.
4. As the person at the gate, I want silence on an open question to mean its stated default, so that "go" is a complete answer.
5. As the reader of the completion report, I want to see which defaults were taken, so that nothing was decided invisibly.
6. As a developer starting a run from the main worktree, I want the skill to create a worktree for me, so that `seed:start` never refuses the claim.
7. As a spec author on either path, `/to-spec` or `/explore-spec`, I want the spec to carry a Placement section beside Seams, so that both paths produce one spec shape.
8. As the drafting agent, I want to read `/codebase-design` before writing Placement, so that "does this deserve to be a deep module, and where" is answered in its own vocabulary.
9. As the exploring agent, I want to report how the repo already groups code, so that the placement question has ground to stand on.
10. As an implementer claiming a ticket by hand, I want `/implement` to read the parent spec's Seams and Placement before building, so that a ticket-only session still knows where the feature lives.
11. As a sub-agent inside an orchestrated run, I want a handoff packet that carries only what no file holds, so that I am not briefed on what I will read anyway.
12. As a sub-agent about to create a file outside the declared home, add a seam the spec doesn't list, or introduce a module the spec didn't name, I want that to be a named stop, so that I don't guess past a design decision.
13. As the person at the gate, I want to set whether such a stop halts and briefs me or self-amends the spec and lists the amendment, so that the autonomy dial is mine per run.
14. As a reviewer, I want `/code-review` to offer an Architecture axis grounded in the spec's Placement and Seams and in `/codebase-design`, so that structure is reviewed like standards are.
15. As a developer running per-ticket reviews, I want that axis off by default, so that ordinary tickets don't get slower.
16. As a developer whose run completes the feature, I want the Architecture axis to run once over the branch, so that the whole feature's structure is checked when it can first be seen.
17. As a developer resuming one or two tickets that don't finish the feature, I want the architecture review skipped, so that partial runs stay cheap.
18. As a developer who knows the review is unnecessary, I want to say so in the invocation, so that I can skip it without a flag.
19. As the person reading architecture findings, I want them routed through `/fix`, so that no new mechanism decides what becomes a ticket.
20. As a manual implementer at the end of a branch, I want the workflow doc to name the architecture review as part of "PR now, or keep going?", so that it is part of the ritual rather than something to remember.
21. As a maintainer, I want `autonomous` deleted and its unique value absorbed, so that no skill exists only to route to another.

## Seams

Skills are prose an agent reads; no suite executes their semantics. The seams that do exist are preferred:

- **The Skill-set contract check and the skills-mirror test**, already in the Stop gate, verify that every skill under `skills/` mirrors into `.claude/skills/` and keeps its frontmatter shape. Deleting `autonomous` and adding reference files under `orchestrate/` and `code-review/` exercise these.
- **`seed-validate-issues.mjs`** verifies spec and ticket frontmatter. A Placement section is body text and needs no new validation.
- **No new seam.** Verification of the behavioural changes is by inspection of the resulting files plus a dry run of idea mode against a small feature idea, the same convention ticket 05 under `skills-to-grill` recorded.

## Placement

- **Home.** `skills/orchestrate/` owns the merged skill. Its planning phases live in `skills/orchestrate/references/planning.md` so batch-mode readers don't wade through them. The Architecture axis lives in `skills/code-review/references/architecture-axis.md`. The spec-template additions live where each template already lives: `skills/to-spec/SKILL.md` and `skills/explore-spec/references/spec-template.md`.
- **Import and export surface.** `/orchestrate <spec-path | idea> [#N #M ...] [free text]`. `/code-review` gains one opt-in axis name, `architecture`, alongside `standards` and `spec`.
- **Convention it follows.** Skills group by feature under `skills/<name>/` with `references/` for disclosed material, mirrored to `.claude/skills/` by `npm run skills:sync`. This spec follows that.

## Implementation Decisions

**One skill, two entry modes.** An argument resolving to a `spec.md` under `.seed/issues/` is batch mode, unchanged. Anything else is an idea. Idea mode runs the three planning phases (explore, spec draft, ticket split, each a sub-agent), commits spec and tickets to the default branch, then falls into the existing briefing. If a spec already exists for the idea's slug the planning phases are skipped from wherever the artifacts already reach; that is the resume path for both modes. `disable-model-invocation: true` stays.

**Idea mode is interview-free.** Judgement calls go into the spec's Open Questions with a recommended default. It is a different product from `/explore-spec`'s co-authoring round and stays so.

**One gate.** Shows what exploration found, the recommended approach, the ticket table with sizes, the Seams and Placement sections, open questions with defaults, the autonomy dial for architectural stops, whether the architecture review will run at the end, and anticipated stop-gates. Silence on an open question means its default. The completion report lists defaults taken and spec amendments made.

**Worktree.** Either mode, when not already in a worktree, creates one under the repo's existing `claude/<slug>` convention before claiming anything.

**Placement in the spec, before the split.** Both `/to-spec`'s template and `/explore-spec`'s spec template gain a Placement section beside Seams with three parts: Home (directory or package the feature owns, new or extended), Import and export surface (the one or two things callers import), Convention it follows (whether the repo groups by feature or by kind, found during exploration). The drafting agent reads `/codebase-design` before writing it. The exploring agent reports the repo's grouping convention.

**Implement reads the spec by rule.** After `seed:start`, `/implement` reads the parent spec's Seams and Placement sections before writing anything. The spec path is derivable from the ticket's own location. Orchestrate's handoff packet no longer carries either; it carries the gate's decisions, cross-ticket context, and ordering reasoning, the things no file holds. Tickets carry no copy.

**The architectural stop-gate has three named triggers.** Creating a file outside the declared home; adding or moving a seam the spec doesn't list; introducing a module the spec didn't name. In a manual session the implementer asks the user. In an orchestrated run the gate's dial decides: halt with a briefing that carries what's built, what remains, the proposed amendment and its effect on remaining tickets; or amend the spec, continue, and list the amendment in the completion report. Default is halt.

**Architecture is a third `/code-review` axis, opt-in, feature-scoped.** It reads the spec's Placement and Seams, `/codebase-design`, and the diff, and asks whether every new file landed in the home, whether the module exposes the named interface and nothing more, whether any seam appeared or moved outside the list, and whether the result is deep or a pass-through. Per-ticket reviews stay Standards plus Spec. Orchestrate's final review adds the Architecture axis when the run leaves the spec with no open tickets, shown at the gate and overridable there or by free text in the invocation ("no architecture review"). The manual path runs it once before the PR; `docs/WORKFLOW.md` names it under "PR now, or keep going?". Findings route through `/fix` like any other.

**Delete `autonomous`.** Its "Delivering work" and "Formatting" sections are system-prompt material and are not carried over.

## Testing Decisions

A good test here observes external behaviour: the mirror exists, the frontmatter parses, the contract check passes, an idea-mode dry run reaches the gate with every section present. Prior art: ticket 05 under `skills-to-grill`, which verified a skill change by inspection plus the structural gates. No test asserts on skill prose.

## Out of Scope

- Parallel ticket execution. `/orchestrate`'s "Why sequential" reasoning stands.
- Changing `/explore-spec`'s co-authoring round.
- Migrating existing specs to carry Placement. The Architecture axis skips with a note when a spec has no Placement section.
- Pushing the branch or opening the PR from the run.

## Further Notes

Reached via a `/grilling` session on 2026-09-07 recorded on ticket 06 under `skills-to-grill`. The grilling's own framing is worth keeping: the two skills never differed in autonomy, both had one gate; they differed in starting point. And the placement gap is a reasoning gap, not a testing gap: everything was green.
