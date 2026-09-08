# Spec draft template

Use for **spec tier**. Write the draft to `.seed/issues/<slug>/spec.md` matching this shape exactly.

## Problem Statement

The problem the user is facing, from the user's perspective.

## Solution

The solution to the problem, from the user's perspective.

## Approach

**Recommended:** [Short name, referencing real files/symbols you found — or "Greenfield" if none exist to extend.]
**Why:** [1-2 sentences — what it gives, what it costs.]

### Alternatives considered

- **[Name]** — [how it works, 2-3 sentences] — trade-off: [X at the cost of Y]
- **[Name]** — [how it works, 2-3 sentences] — trade-off: [X at the cost of Y]

## User Stories

A long, numbered list, each: `As an <actor>, I want a <feature>, so that <benefit>`. Extensive — cover all aspects of the feature you can already see from exploration; thin coverage here is fine wherever an Open Question below still gates it.

## Seams

The seams to test the feature at. Prefer existing seams over new ones, and the highest seam possible; the fewer across the codebase, the better.

## Placement

- **Home.** The directory or package the feature owns, new or extended.
- **Import and export surface.** The one or two things callers import; everything else internal.
- **Convention it follows.** Whether the repo groups code by feature or by kind, per what exploration found.

## Implementation Decisions

Decisions the exploration already settled — modules to build/modify, interfaces, schema, API contracts. No file paths or code snippets (they go stale) unless a decision genuinely needs one to be unambiguous.

## Testing Decisions

What makes a good test here, which modules will be tested, and prior art — similar tests already in the codebase.

## Out of Scope

Things deliberately not covered, including anything a reasonable reader might assume is in scope.

## Open Questions

Only include this section if questions remain — omit it entirely once every question is resolved, the same way every other conditional section in this repo's docs is dropped once it has nothing to say.

- **[Question]** — recommended default: [what the exploring agent would pick and why, one sentence]. [Why this needs a human: priority trade-off / scope boundary / behavior the code doesn't already imply.]

## Further Notes

Anything else worth flagging — including which parts of this draft are firmest (grounded in strong precedent) versus shakiest (thin exploration, worth a second look).
