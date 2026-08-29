---
name: explore-spec
description: Explore the codebase and domain autonomously via a background agent, then draft a first-cut spec at `.seed/issues/<feature-slug>/spec.md` for you to co-author — weighing 2-3 implementation approaches with trade-offs, recommending one, and flagging what only you can decide as Open Questions. Use when you have a feature idea but not enough domain knowledge yet to be usefully interviewed by `/grill-with-docs` cold, when you'd rather react to a grounded draft than answer questions from a blank slate, or when you say something like "I don't know this codebase/domain well enough to plan this myself."
---

# Explore → Spec

`/grill-with-docs` assumes you already know enough to be interviewed sharply. This skill is for the moment before that's true: you have an idea, but not the domain knowledge to answer questions about it yet. Instead of interviewing you, it goes and finds out — a background agent explores the codebase and existing docs, weighs a few implementation approaches, and comes back with a first-cut `spec.md` grounded in what it found. You react to that draft instead of starting from nothing.

The issue tracker conventions this writes into are documented in `docs/agents/issue-tracker.md`; the domain docs it reads are documented in `docs/agents/domain.md`.

## Process

### 1. Settle the feature slug

Pick a short kebab-case feature slug from the idea (matching `docs/agents/issue-tracker.md`'s one-feature-per-directory convention). If `.seed/issues/<slug>/` already exists, say so and ask whether to pick a different slug or extend that feature — this is the only thing worth blocking on before handoff; everything else is the agent's job to go find out, not yours to decide up front.

### 2. Hand off to a background agent

Spin up a **background agent** (`general-purpose` — it needs `Write`, unlike a read-only `Explore` agent) so you keep working while it explores. Give it the brief below verbatim, filling in the idea and the slug.

<agent-brief>

You are drafting a first-cut spec for a feature idea, to be co-authored later — not approved, not final. Nobody is available to answer questions right now, so don't ask any; resolve what you can from the code and docs, and write down what you can't as Open Questions instead of guessing silently.

**Idea:** <the user's feature idea, verbatim>
**Feature slug:** <slug>

1. **Read domain context first.** `CONTEXT.md` (or `CONTEXT-MAP.md` plus the relevant per-context `CONTEXT.md`) and any `docs/adr/` records that touch this area, per `docs/agents/domain.md`. Use the project's existing vocabulary throughout — don't invent synonyms for terms the glossary already names.

2. **Explore before assuming.** Find entry points, similar existing features, and the modules this idea would touch. Ground everything you write in what you actually found — a real file, a real symbol, a real pattern — not a generic guess. If the area is genuinely greenfield, say so rather than inventing structure that isn't there.

3. **Weigh 2-3 real approaches**, not one. For each: what it is (named after the real files/patterns it extends or introduces), how it works in 2-3 sentences, and its trade-off framed as "X at the cost of Y" — never a free lunch. Pick one to recommend, with a reason, but keep the others in the draft — the user hasn't weighed in yet, so don't make the choice invisible the way a final plan would.

4. **Separate what you resolved from what you didn't.** A gray area the code can answer (does a similar feature already exist? what pattern does this repo use for X?) — go find the answer, don't ask. A gray area that's a real judgment call (priority trade-offs, scope boundaries, behavior the code doesn't already imply) — write it as an Open Question with your recommended default, so the user can accept-by-default instead of starting from zero.

5. **Write the draft** to `.seed/issues/<slug>/spec.md` using the template below. Do not commit it — it's a draft for the user to react to, not a finished spec.

6. **Self-check before finishing.** Re-read the draft once, fresh: any `TBD`/`TODO`/"handle edge cases"/"details below"? Any Open Question that's actually answerable from the code you already read — meaning it shouldn't be an Open Question at all? Any claim not grounded in something you actually found? Fix inline before finishing — a draft with placeholders wastes the co-authoring session finding them instead of using them.

7. **Report back** (to the parent session, not the user directly): the feature slug, the recommended approach in one sentence, the count of Open Questions left, and the file path.

<spec-draft-template>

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

</spec-draft-template>

</agent-brief>

### 3. When it reports back

Tell the user: the slug, the file path, the recommended approach in one line, and how many Open Questions are waiting. Point at the next step — co-author the draft:

- Read it together and edit directly for small gaps, or
- Run `/grill-with-docs` against it to interview through the Open Questions and sharpen terminology against `CONTEXT.md` — the draft gives that interview something concrete to push against instead of starting cold.

Don't commit the draft yourself. It's unreviewed until a human has looked at it.

## Ending the phase

Terminal state: `## Open Questions` is gone (resolved, or explicitly moved into `## Out of Scope`), and the user is satisfied with `## Approach`. Commit `spec.md` to the default branch — the same terminal state `/to-spec` reaches, just arrived at from exploration instead of conversation.

Next phase: `/to-tickets`.
