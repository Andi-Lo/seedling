---
State: effort
---

## Problem Statement

Seedling's workflow was shaped around models with small, fragile context windows. Every Issue gets
a fresh session, and `/orchestrate` hands every Issue to a cold Sonnet subagent with a prose
handoff packet. With a model that holds a 1M-token window and delegates on its own, that shape
costs more than it buys: each Issue rebuilds context from scratch, the spec is read roughly 2N+1
times for N Issues, reviews are spread across Issues, and design fragments across agents that each
see one slice.

The shape also leaves gaps. An orchestrated Batch can end with no Spec review at all: `seed:close`
checks only that acceptance boxes are ticked, and the semantic read sits behind an "ask me" rule a
subagent cannot follow. Architecture is guarded by a single home folder per feature, so files
dumped flat inside that folder pass every check; a consumer feature shipped green with every file
in a generic `lib/`. Nothing looks at an Issue's diff between closes, so structural drift surfaces
only at the end, if at all.

The developer also wants a way to try an idea for real — built in the actual codebase, unattended —
and judge the result instead of planning it first, without leaving tracker artefacts behind when
the idea is thrown away.

## Solution

The **Batch** becomes the unit seedling works and reviews in ([ADR
0012](../../../docs/adr/0012-work-and-review-per-batch-not-per-ticket.md)). `/implement` works a
Batch in one session: one start gate, then each Issue in dependency order from `seed:start` to
`seed:close`, then one review over the whole diff before the PR. `/orchestrate` folds into it and
retires.

Each close runs mechanical checks only — the gate, ticked acceptance criteria, a **Built section**,
and a structural check. The Built sections, in the order the Issues closed, are the Batch's
ledger. The one review covers Spec, Standards, and Architecture in a single pass; Architecture
checks the result against the structural conventions in `ARCHITECTURE.md` and the Built sections,
and the Batch restructures before the PR when it finds drift.

A Batch may split or add Issues within the spec's scope and reports each at the end. The main
session builds; it delegates only noisy work or large self-contained Issues.

`/spike <idea>` builds an idea unattended on its own branch — spec, Issues, and a Batch included —
and ends with a report and a keep-or-discard choice.

## User Stories

### Working a Batch

1. As a developer, I want `/implement` to accept a spec or several Issues and work them in one session, so that I don't rebuild context for every Issue.
2. As a developer, I want a single Issue worked alone to behave as a Batch of one, so that there is one workflow to learn.
3. As a developer, I want the Batch to work its Issues in dependency order from `Blocked by:`, so that blockers are built first whatever their numbers.
4. As a developer, I want `seed:start` to refuse a second claim while the session's current Issue is open, so that a Batch can never lose an Issue's binding and its staging scope.
5. As a developer, I want the refusal to name the open Issue, so that I know what to close first.
6. As a developer, I want start, close, and start-the-next to work in one session, so that a Batch moves without `/clear` between Issues.
7. As a developer, I want a Batch whose context runs long to continue in a fresh session on the same worktree, so that a long Batch still finishes.
8. As a developer, I want the Batch to read the spec once and keep it, so that the spec is not re-read per Issue.

### The start gate

9. As a developer, I want one confirmation before any code is written, so that I set the Batch's course once and then leave it running.
10. As a developer, I want the gate to show the Issue order, which Issues are in scope, and which are done or blocked, so that I see what will be built.
11. As a developer, I want the gate to show the spec's area and interface and the `ARCHITECTURE.md` conventions that apply, so that I check the structure before code exists.
12. As a developer, I want the gate to state when the Batch will stop instead of deciding itself, so that I know what will interrupt it.
13. As a developer, I want the gate to ask whether to land, defaulting to no, so that nothing reaches the remote unless I said so.
14. As a developer, I want a plain "go" at the gate to accept every default, so that confirming takes one word.

### Closing an Issue

15. As a developer, I want every close to run the gate, check that every acceptance box is ticked, require a Built section, and run the structural check, so that each Issue is verified mechanically without an agent's judgement.
16. As a developer, I want `seed:close` to refuse `done` when the Issue has no Built section, so that the ledger can never miss an Issue.
17. As a developer, I want `wontfix`, `superseded`, and `resolved` closes exempt from the Built requirement, so that Issues that built nothing close cleanly.
18. As a developer, I want the edit that sets `Status: done` on an Issue without a Built section blocked, the same way an unticked box is, so that the mistake is caught where it is made.
19. As a developer, I want the Built section to list each file the Issue created with the convention it follows, plus its entry points and seams, so that the next Issue and the reviewer know what exists and why it sits where it does.
20. As a developer, I want the Built section to record any Issue the Batch split off or added, and any placement decision, so that re-planning is visible in the record.
21. As a developer, I want the Batch's ledger to be its Built sections in close order, committed with each Issue, so that it survives compaction, a new session, or a different machine without a separate file.

### Structural drift

22. As a developer, I want each close to warn when an Issue leaves a folder over its file limit, so that a flat dump shows up at the Issue that caused it.
23. As a developer, I want each close to warn when the branch adds a new top-level folder, so that a new area of the codebase is never created silently.
24. As a developer, I want the structural limits and exempt folders in a configuration file I own, so that I tune them to my project.
25. As a developer, I want a folder to need an explicit exemption to stay over its limit, so that every exception is a reviewable change with a reason.
26. As a developer, I want the structural check to warn rather than block while I work, so that half-finished restructuring never blocks every turn.
27. As a developer, I want the Batch review to resolve every structural warning before the PR — by restructuring or by an exemption with a reason — so that drift never reaches the PR unaddressed.

### Reviewing a Batch

28. As a developer, I want one review over the whole Batch diff before the PR, so that review costs one pass and sees how later Issues changed earlier ones.
29. As a developer, I want that review to check Spec, Standards, and Architecture in one pass, so that no axis is skipped.
30. As a developer, I want the Spec axis to read the spec and the Batch's Issues, so that what was built is checked against what was asked.
31. As a developer, I want the Architecture axis always on, checked against `ARCHITECTURE.md`'s conventions and the Built sections, so that a partial Batch is checked too.
32. As a developer, I want in-scope review findings fixed inside the Batch through `/fix` before the PR, so that the PR arrives clean.
33. As a developer, I want `/implement` to stop asking whether to hand over to review, so that the review runs every time.

### Re-planning

34. As a developer, I want a running Batch to split one of its Issues or add a prerequisite within the spec's scope without asking, using the next free number and `--blocks`, so that surprises don't stop a long Batch.
35. As a developer, I want each such change reported at the end, so that I see how the plan moved.
36. As a developer, I want findings that would exist without the spec collected and shown to me at the end, so that out-of-scope work still waits for my decision.
37. As a developer, I want a Batch to stop with a recommendation when an out-of-scope finding blocks it, so that it never works around a problem it should not fix alone.

### Delegation

38. As a developer, I want the main session to build by default, so that what Issue 1 built informs Issue 2.
39. As a developer, I want the Batch to delegate only noisy work and large self-contained Issues, so that the main window stays for decisions and code.
40. As a developer, I want a delegated agent to receive the Issue path, the Batch's goal, and the earlier Built sections, not prose, so that it reads only what it needs.
41. As a developer, I want parallel work only in separate worktrees on disjoint areas, so that two agents never fight over one tree.
42. As a developer, I want delegated agents to inherit the session's model, so that no model is pinned behind my back.

### Ending a Batch

43. As a developer, I want a clean Batch to push and open the PR only if I said land at the gate, so that landing stays my decision.
44. As a developer, I want a clean Batch I did not land to stop with the branch local and the PR description ready, so that I land it when I choose.
45. As a developer, I want a halted Batch to never push and to report what is done, what is open, and what it recommends, so that I pick up where it stopped.

### Spikes

46. As a developer, I want `/spike <idea>` to build the idea for real on its own worktree and branch, so that I judge a working result instead of a plan.
47. As a developer, I want the Spike to explore, write a spec, cut Issues, and run a Batch without asking me, so that the ceremony costs me nothing.
48. As a developer, I want every design choice the Spike made written into its spec as decided without me, with the reason, so that I see what it assumed.
49. As a developer, I want the Spike to stop only for irreversible actions, so that it runs unattended.
50. As a developer, I want the Spike's spec and Issues to stay on its branch, so that a discarded Spike leaves nothing on the default branch.
51. As a developer, I want the Spike to end with a report — what it built, the decisions it took, how to try it — and a keep-or-discard choice, so that judging it is one step.
52. As a developer, I want keeping a Spike to land it as a PR with its spec, Issues, and Built sections, so that a kept Spike has the same record as planned work.
53. As a developer, I want discarding a Spike to delete its worktree and branch after I confirm, so that nothing is lost by accident.
54. As a developer, I want a Spike never to push on its own, so that nothing I have not judged reaches the remote.

### Specs, Issues, and docs

55. As a developer, I want `/to-spec`'s Placement section to ask only for the feature's area and interface, so that a spec stops predicting structure it cannot know yet.
56. As a developer, I want `/to-tickets` to write Issues that name their slice and the spec sections they deliver, adding only what the spec does not say, so that Issues stop retelling the spec.
57. As a developer, I want `document-architecture` to write the structural conventions into `ARCHITECTURE.md`, including how a folder groups its files once it grows, so that structure has written rules.
58. As a developer, I want the router and the workflow doc to describe Batches instead of `/clear` per Issue, so that the documentation matches how work runs.
59. As a developer, I want `issue-tracker.md` to state the in-scope exception to "never create an Issue on your own judgement" and the Built section's format, so that the rule an agent reads matches what a Batch does.
60. As a developer, I want `/explore-spec` to stay the way to turn an idea into a spec for grilling, so that planning an idea and spiking it remain two distinct choices.
61. As a v4 consumer, I want `/orchestrate` removed from my tree on the next apply, so that I am not left with a skill that contradicts `/implement`.

## Seams

1. **The tracker ritual, run end to end in a scratch git repository.** Extends the existing ritual tests: second-claim refusal naming the open Issue, start → close → start-the-next in one session, the Built requirement on `done` with the exempt statuses, the hook blocking a `done` edit without a Built section, and `seed:new-issue --blocks` mid-Batch. Chosen because it is the boundary agents actually drive; the session-store and ticket-check functions stay tested beneath it.
2. **The structural check's command line, run in scratch repositories.** One decision function — given the files the branch added since its merge-base, the folders they landed in, the configured limits, and the exemptions, it returns warnings — exposed through one command that `seed:close` and the Batch review call. Chosen because it is a new, deterministic rule with clear inputs; testing it through its command line covers the wiring as well.
3. **Skill-text contracts, anchored to sections.** Extends the existing presence-test pattern: no live Skill or doc points at `/orchestrate`; `/implement` states the Batch rules (one claim at a time, the start gate's four items, Built at close, in-scope re-planning, the delegation rule, landing default no); `/spike` exists and the router lists it; `/to-spec`'s Placement asks only for area and interface; `/code-review` runs three axes in one pass with Architecture always on when run for a Batch; `issue-tracker.md` carries the exception and the Built format. Chosen because Skill text has no other rail, and a rule that lives only in a Skill disappears silently when the Skill is rewritten.

## Placement

- **Home.** Extends the v4 layout, since this effort runs before v5 moves anything. The tracker guards and the structural check live with the tracker scripts and their library, beside the issue validator; the check's limits live in a consumer-owned configuration file following the comment-ratio configuration's pattern. Skill text lives in the Skill source directory, mirrored by `skills:sync`. Docs live with the Harness docs. Contract tests live with the other text-contract tests.
- **Import and export surface.** One new command, the structural check, and its one decision function. Everything else changes existing entry points: `seed:start`, `seed:close`, the ticket check and its hook, and the Skills.
- **Convention it follows.** Today's grouping by kind and location; v5 regroups by feature.

## Implementation Decisions

- **One claim at a time.** `seed:start` refuses a claim when the session's bound Issue differs from the requested one and is not terminal, naming it. Re-claiming the same Issue stays a no-op plus a re-bind.
- **Batch invocation.** `/implement` takes a spec path, Issue paths, or `#N` numbers. With a spec it works every open Issue in the order the tracker's topological sort gives; with numbers it works those, still ordered by dependency. A single Issue is a Batch of one and gets the same gate, checks, and review.
- **Start gate.** Shows the Issue order with in-scope, done, and blocked Issues; the spec's area and interface with the applicable conventions; the stop conditions — a design choice the spec and conventions leave open, an irreversible action, a blocking out-of-scope finding; and the land choice, default no. A reply that only confirms takes every default.
- **Stop conditions replace the human-only rules.** `/implement` drops "ask me whether to hand over to code-review" and the per-Issue "ask the user" architectural stops. It stops when a file falls outside the spec's area or a change alters the interface or seams beyond the spec; a new module inside the area is governed by conventions, not a stop.
- **Built section.** A `## Built` section written before closing `done`: each created file with the convention it follows, entry points and seams added, Issues split off or added with their numbers, and any placement decision with its reason. The ticket check requires it for `done` and exempts `wontfix`, `superseded`, and `resolved`; the ticket-check hook blocks the edit that sets `done` without it.
- **Structural check.** Considers files added on the branch since its merge-base with the default branch. Warns for each folder holding more files than its limit (default 7, per-folder overrides and exempt globs in the configuration file) and for each top-level folder absent on the default branch. `seed:close` runs it and prints warnings without refusing the close. The Batch review lists every open warning, and the Batch cannot land while one stands unresolved — resolved by restructuring or by adding an exemption with a reason.
- **One review per Batch.** Runs `/code-review` once over the branch's diff from its merge-base, on Spec, Standards, and Architecture in one pass. Spec reads the spec and the Batch's Issues; Architecture reads `ARCHITECTURE.md`'s conventions, the Built sections, and the structural warnings. Standalone `/code-review` keeps its `architecture` argument; a Batch always passes it.
- **Re-planning.** In-scope means work that would not exist without the spec. In-scope splits and additions use `seed:new-issue` with the next free number and `--blocks`; the original Issue's acceptance criteria narrow when it splits. Each is recorded in the discovering Issue's Built section and the end report. Out-of-scope findings follow the findings rule: collected and reported at the end, or a stop when blocking.
- **Delegation.** Stated in `/implement` as a rule of judgement: build in the main session; delegate broad searches, large reads, wide mechanical changes, and large self-contained Issues; pass the Issue path, the Batch's one-sentence goal, and the earlier Built sections; run parallel work only in separate worktrees on disjoint areas; pin no model.
- **Landing.** On a clean finish (every Issue terminal, review findings fixed, no open structural warning, clean working tree), push and open the PR only when the gate said land; otherwise stop with the branch local and the PR description drafted. A halted Batch never pushes.
- **Spike.** A new `/spike <idea>` Skill: creates a worktree and branch, explores the idea, writes a spec carrying a "Decided without you" section, cuts Issues, and runs a Batch whose stop conditions shrink to irreversible actions. Its tracker files stay on its branch. It ends with a report — what it built, the decisions, how to try it — and asks keep or discard. Keep lands the branch as a PR after confirmation; discard deletes the worktree and branch after confirmation. It never pushes on its own.
- **`/orchestrate` retires.** The Skill and its planning reference are deleted; the router, the workflow doc, and every Skill that names it are re-pointed to `/implement` or `/spike`. Its retired paths join the manifest's retired list so v4 consumers lose them on the next apply. Its progress markers and its stop-with-a-recommendation form move into `/implement`.
- **`/to-spec`.** Placement asks for the feature's area (the existing part of the codebase it belongs to) and its interface (the one or two things callers use), plus the conventions it follows; it no longer asks for a home folder or a module list.
- **`/to-tickets`.** "What to build" names the slice and the spec sections it delivers and adds only what the spec does not say — divergences, ordering traps, findings from cutting. Acceptance criteria carry the weight.
- **`document-architecture`.** Its output gains a structural-conventions section: how each area is laid out and when a folder must group by sub-concern. The section points at the structural check's configuration for the numbers rather than restating them.
- **Docs.** `issue-tracker.md` gains the in-scope exception and the Built section's format. The workflow doc and the router describe Batches, the start gate, one review per Batch, and Spikes, and drop `/clear` per Issue and `/orchestrate`.
- **Manifest.** New files are registered; the structural configuration is `config`-class, so v4 consumers receive it once and own it afterwards.

## Testing Decisions

- A good test drives one of the three seams and asserts on what an agent or developer observes: a command's exit code and output, the files and commits in a scratch repository, or the presence of a rule in a named section of a Skill. Expected values come from fixtures and literals, never recomputed the way the code computes them.
- **Ritual tests** build a scratch git repository with a feature and several Issues, run `seed:start`, `seed:close`, and `seed:new-issue` as child processes under one session id, and assert on refusals, statuses, commits, and the session store. Prior art: `seed-ritual.test.mjs`, `seed-session.test.mjs`, `seed-check-ticket.test.mjs`, `seed-check-ticket-hook.test.mjs`.
- **Structural-check tests** build scratch repositories with a default branch and a feature branch, add files in shapes that cross and stay under the limit, add a new top-level folder, and configure overrides and exemptions; they assert on the warnings printed. Prior art: `seed-validate-issues` and its tests.
- **Text-contract tests** read the named Skills and docs and assert the required rule sits in the named section, and that no live Skill or doc mentions `/orchestrate`. Prior art: `memory-nudge-presence.test.mjs`, `skills-contract.test.mjs`, `harness-doc-links.test.mjs`.
- Behaviour that only an agent exercises — whether a Batch actually delegates noisy work, how a Spike explores — is not unit-testable. The first real Batch, `seed-bundle`, is its end-to-end check.

## Out of Scope

- Moving any of this into the Seed bundle — `seed-bundle` does that after this effort lands, and its tickets already expect this effort's changes.
- Converting the structural limits into **Consumer config** — `seed-bundle` ticket 02 does that.
- Extending `/improve-codebase-architecture` to survey drift against the conventions — `seed-bundle` ticket 04 does that.
- Parallel Batches across worktrees beyond the rule that allows them; no tooling coordinates them.
- Reviewing or re-cutting Issues that already exist in the tracker; existing Issues stay as written.
- GitHub Copilot.

## Further Notes

This effort runs before `seed-bundle`, whose ticket 01 is blocked by it, so v5 is built with the Batch workflow and is its first real test. `seed-bundle` tickets 02–04 already cite ADR 0012 for the changes this effort makes.

The structural check runs at close, not as a Stop-gate step. A Stop gate that blocks half-finished work on every turn was a recorded pain point (harness-hardening ticket 22), and an Issue mid-build may legitimately pass through an over-limit state; the Batch review is where an unresolved warning blocks.

`/explore-spec` and `/spike` are deliberately two choices: one turns an idea into a draft spec for grilling, the other builds the idea and is judged by its result.
