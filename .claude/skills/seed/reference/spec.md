This skill takes the current conversation context and codebase understanding and produces a spec. Do NOT interview the user — just synthesize what you already know.

The issue tracker and triage label vocabulary are documented in `.claude/skills/seed/docs/issue-tracker.md` and `.claude/skills/seed/docs/triage-labels.md`.

## Process

1. Explore the repo to understand the current state of the codebase, if you haven't already. Use the project's domain glossary vocabulary throughout the spec, and respect any ADRs in the area you're touching.

2. Sketch out the seams at which you're going to test the feature. Existing seams should be preferred to new ones. Use the highest seam possible. If new seams are needed, propose them at the highest point you can. The fewer seams across the codebase, the better - the ideal number is one.

Then decide placement: name the feature's area — the existing part of the codebase it belongs to — and its interface, the one or two things callers use. Name the conventions it follows, from the architecture document if present, resolved using [Architecture document](../docs/instructions.md#architecture-document). Don't predict folders or a module list: the code doesn't exist yet, and structure inside the area is governed by the conventions and checked when the Batch is reviewed.

Check with the user that both the seams and the placement match their expectations.

3. Write the spec using the template below, then publish it to the project issue tracker. Apply the `ready-for-agent` triage label - no need for additional triage.

<spec-template>

## Problem Statement

The problem that the user is facing, from the user's perspective.

## Solution

The solution to the problem, from the user's perspective.

## Behaviours

A numbered list of what the feature does. Each line is one rule a reviewer can check from outside: who or what acts, and what happens.

<behaviour-example>
1. The overview shows the balance of each of the customer's accounts.
2. A transfer above the daily limit is refused before any money moves, so that a typo cannot empty an account.
</behaviour-example>

- State each rule once. A rule in this list appears nowhere else in the spec.
- Add a reason after "so that" only where a reader would not guess it.
- The list is complete when every behaviour a reviewer could check has a line. Length is no goal.
- Tickets cite these lines by number. Once tickets exist, add a new line at the end and renumber nothing.

## Seams

The seams sketched in step 2, and why each was chosen over the alternatives.

## Placement

- **Area.** The existing part of the codebase the feature belongs to.
- **Interface.** The one or two things callers use; everything else internal.
- **Conventions it follows.** The structural conventions that apply, from the resolved architecture document or the repo's evident grouping.

## Implementation Decisions

How the Behaviours are built. A decision restates no Behaviour: what the feature does lives in that list, and how it does it lives here. This can include:

- The modules that will be built/modified
- The interfaces of those modules that will be modified
- Technical clarifications from the developer
- Architectural decisions
- Schema changes
- API contracts
- Specific interactions

Do NOT include specific file paths or code snippets. They may end up being outdated very quickly.

Exception: if a prototype produced a snippet that encodes a decision more precisely than prose can (state machine, reducer, schema, type shape), inline it within the relevant decision and note briefly that it came from a prototype. Trim to the decision-rich parts — not a working demo, just the important bits.

## Testing Decisions

A list of testing decisions that were made. Include:

- A description of what makes a good test (only test external behavior, not implementation details)
- Which modules will be tested
- Prior art for the tests (i.e. similar types of tests in the codebase)

## Out of Scope

A description of the things that are out of scope for this spec.

## Further Notes

Any further notes about the feature. Evidence — counts, measurements, a replayed incident — goes to a research file or an ADR, and the spec cites it.

</spec-template>

## Ending the phase

Commit the published spec to the default branch — planning artifacts land there before implementation starts, not on a feature branch. Next phase: `/seed tickets`.
