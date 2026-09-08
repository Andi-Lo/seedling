---
name: explore-spec
description: Explore the codebase and domain autonomously via a background agent, then draft a first-cut spec at `.seed/issues/<feature-slug>/spec.md` for you to co-author — weighing 2-3 implementation approaches with trade-offs, recommending one, and flagging what only you can decide as Open Questions. Also works one tier down, pointed at a feature that already has a spec, it drafts a single ticket under that feature's `issues/` instead. Use when you have a feature idea but not enough domain knowledge yet to be usefully interviewed by `/grill-with-docs` cold, when a small addition to an existing feature needs the same grounding but not a whole new spec, when you'd rather react to a grounded draft than answer questions from a blank slate, or when you say something like "I don't know this codebase/domain well enough to plan this myself."
---

# Explore → Spec

`/grill-with-docs` assumes you already know enough to be interviewed sharply. This skill is for the moment before that's true: you have an idea, but not the domain knowledge to answer questions about it yet. Instead of interviewing you, it goes and finds out — a background agent explores the codebase and existing docs, weighs a few implementation approaches, and comes back with a first-cut draft grounded in what it found. You react to that draft instead of starting from nothing.

It writes at two tiers, matching the tracker's own hierarchy (`docs/agents/issue-tracker.md`):

- **Spec tier** — a whole feature, new or existing: `.seed/issues/<slug>/spec.md`.
- **Ticket tier** — one ticket, subordinate to a feature that already has a spec: `.seed/issues/<slug>/issues/NN-<ticket-slug>.md`. For when the idea is naturally a small addition to work already spec'd, not a reason to plan a whole feature over again.

The issue tracker conventions this writes into are documented in `docs/agents/issue-tracker.md`; the domain docs it reads are documented in `docs/agents/domain.md`.

## Process

### 1. Settle the tier and feature slug

Pick the tier first — spec or ticket — from how the idea was described. If it's not obvious, ask.

- **Spec tier**: pick a short kebab-case feature slug (matching `docs/agents/issue-tracker.md`'s one-feature-per-directory convention). If `.seed/issues/<slug>/` already exists, say so and ask whether to pick a different slug or extend that feature.
- **Ticket tier**: the named feature must already have `.seed/issues/<slug>/spec.md`. A ticket with no spec to sit under isn't a sub-tier of anything — it's a fresh feature wearing a ticket's clothes. If the feature doesn't exist yet, say so and recommend spec tier instead.

This is the only thing worth blocking on before handoff; everything else is the agent's job to go find out, not yours to decide up front.

### 2. Hand off to a background agent

Spin up a **background agent** (`general-purpose` — it needs `Write`, unlike a read-only `Explore` agent) so you keep working while it explores. Give it the brief below verbatim, filling in the idea, the tier, and the slug.

<agent-brief>

You are drafting a first-cut {{spec for a feature idea / ticket for an addition to an existing feature}}, to be co-authored later — not approved, not final. Nobody is available to answer questions right now, so don't ask any; resolve what you can from the code and docs, and write down what you can't as Open Questions instead of guessing silently.

**Idea:** <the user's feature idea, verbatim>
**Tier:** <spec | ticket>
**Feature slug:** <slug>

1. **Read domain context first.** `CONTEXT.md` (or `CONTEXT-MAP.md` plus the relevant per-context `CONTEXT.md`) and any `docs/adr/` records that touch this area, per `docs/agents/domain.md`. Use the project's existing vocabulary throughout — don't invent synonyms for terms the glossary already names. **Ticket tier only:** also read `.seed/issues/<slug>/spec.md` in full, and every existing file under `.seed/issues/<slug>/issues/` — the ticket must fit that spec's `## Approach` and respect its `## Out of Scope`. If the idea actually falls inside that Out of Scope, don't draft around it silently — say so as the first line of your report back; that's a conflict for the user to resolve, not yours to paper over.

2. **Explore before assuming.** Find entry points, similar existing features, and the modules this idea would touch. Ground everything you write in what you actually found — a real file, a real symbol, a real pattern — not a generic guess. If the area is genuinely greenfield, say so rather than inventing structure that isn't there. Note how the repo already groups code — by feature or by kind — so the placement question in step 5 has ground to stand on.

3. **Weigh 2-3 real approaches**, not one. For each: what it is (named after the real files/patterns it extends or introduces), how it works in 2-3 sentences, and its trade-off framed as "X at the cost of Y" — never a free lunch. Pick one to recommend, with a reason, but keep the others in the draft — the user hasn't weighed in yet, so don't make the choice invisible the way a final plan would. **Ticket tier:** keep this to a couple of sentences per approach inside `## What to build` — a ticket is one slice, not a document, so don't inflate it with the full spec-tier structure.

4. **Separate what you resolved from what you didn't.** A gray area the code can answer (does a similar feature already exist? what pattern does this repo use for X?) — go find the answer, don't ask. A gray area that's a real judgment call (priority trade-offs, scope boundaries, behavior the code doesn't already imply) — write it as an Open Question with your recommended default, so the user can accept-by-default instead of starting from zero.

5. **Write the draft.**
   - **Spec tier:** read `skills/explore-spec/references/spec-template.md` for the exact shape, then write to `.seed/issues/<slug>/spec.md` matching it. Before writing the Placement section, read `/codebase-design` and answer whether this feature deserves its own module and where, grounded in the grouping convention you found in step 2.
   - **Ticket tier:** read `skills/explore-spec/references/ticket-template.md` for the exact shape. List `.seed/issues/<slug>/issues/` and pick the next unused `NN` — numbers are identity, never a sub-number (`01a`) and never a renumber of a sibling to slot this one in earlier (`docs/agents/issue-tracker.md`). Set `Blocked by:` from the sibling tickets you read in step 1 — name any that genuinely gate this one, "none" only if you checked and found none do; don't leave it defaulted without checking. If instead this new ticket is itself a late prerequisite — something an existing sibling should have waited on — say so in your report-back (step 7) rather than hand-editing that sibling's `Blocked by:` inside this uncommitted draft; the human co-authoring the draft applies it with `seed:new-issue --blocks <NN,NN>` once they accept the ticket. Set `Status: needs-triage` if any Open Questions remain, `Status: ready-for-agent` if none do — the same fully-specified-or-not distinction `docs/agents/triage-labels.md` uses everywhere else. Write to `.seed/issues/<slug>/issues/<NN>-<ticket-slug>.md`.

   Either way, do not commit the draft — it's for the user to react to, not a finished artifact.

6. **Self-check before finishing.** Re-read the draft once, fresh: any `TBD`/`TODO`/"handle edge cases"/"details below"? Any Open Question that's actually answerable from the code you already read — meaning it shouldn't be an Open Question at all? Any claim not grounded in something you actually found? Fix inline before finishing — a draft with placeholders wastes the co-authoring session finding them instead of using them.

7. **Report back** (to the parent session, not the user directly): the tier, the feature slug (plus ticket number and filename for ticket tier), the recommended approach in one sentence, the count of Open Questions left, and the file path. Ticket tier: lead with the Out-of-Scope conflict from step 1 if you found one.

</agent-brief>

The exact draft shape lives in `skills/explore-spec/references/spec-template.md` (spec tier) and `skills/explore-spec/references/ticket-template.md` (ticket tier) — the agent-brief's step 5 points at whichever one matches the tier in play.

### 3. When it reports back

**Spec tier:** tell the user the slug, the file path, the recommended approach in one line, and how many Open Questions are waiting.

**Ticket tier:** tell the user the slug, the ticket number and filename, the recommended approach in one line, how many Open Questions are waiting, and any Out-of-Scope conflict the agent flagged. A conflict means the idea doesn't belong under this feature as drafted — resolve that with the user before anything else.

Either way, point at the next step — co-author the draft:

- Read it together and edit directly for small gaps, or
- Run `/grill-with-docs` against it to interview through the Open Questions and sharpen terminology against `CONTEXT.md` — the draft gives that interview something concrete to push against instead of starting cold.

Don't commit the draft yourself. It's unreviewed until a human has looked at it.

## Ending the phase

**Spec tier:** terminal state is `## Open Questions` gone (resolved, or explicitly moved into `## Out of Scope`) and the user satisfied with `## Approach`. Commit `spec.md` to the default branch — the same terminal state `/to-spec` reaches, just arrived at from exploration instead of conversation. Next phase: `/to-tickets`.

**Ticket tier:** terminal state is the same — Open Questions resolved, `Status:` reflects that (`ready-for-agent` once none remain). Commit the ticket file to the default branch — the same terminal state `/to-tickets` reaches for one ticket, just arrived at from exploration instead of a breakdown session. Next phase: `/implement`, straight on this ticket.
