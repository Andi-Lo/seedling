Turn the conversation and your codebase understanding into a spec. Synthesize what you know instead of interviewing the user, and confirm only the seams and placement (step 2). Tracker layout: `.claude/skills/seed/docs/issue-tracker.md`.

## Process

1. Explore the repo if you have not yet. Use the project's glossary terms throughout the spec, and respect the ADRs in the area.

2. Sketch the seams at which you will test the feature. Prefer existing seams to new ones. Use the highest seam possible, and propose any new seam as high as you can. The fewer seams across the codebase, the better; one is ideal.

   Then decide placement. Name the feature's area (the existing part of the codebase it belongs to), its interface (the one or two things callers use), and the conventions it follows, from the architecture document resolved per [Architecture document](../docs/architecture-document.md#the-architecture-document) when one exists. Predict no folders or module list: the conventions govern structure inside the area, and the Batch review checks it.

   Confirm with the user that the seams and the placement match their expectations.

3. Write the spec to `.seed/issues/<feature-slug>/spec.md` from the template below.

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

Commit the spec to the default branch, not a feature branch, before implementation starts. Next phase: `/seed tickets`.
