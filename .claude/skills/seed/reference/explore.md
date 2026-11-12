# Explore → Spec

`/seed grill` assumes you already know enough to be interviewed sharply. This skill is for the moment before that's true: you have an idea, but not the domain knowledge to answer questions about it yet. Instead of interviewing you, it goes and finds out — a background agent explores the codebase and existing docs, weighs a few implementation approaches, and comes back with a first-cut draft grounded in what it found. You react to that draft instead of starting from nothing.

It writes at two tiers, matching the tracker's own hierarchy (`.claude/skills/seed/docs/issue-tracker.md`):

- **Spec tier** — a whole feature, new or existing: `.seed/issues/<slug>/spec.md`.
- **Ticket tier** — one ticket, subordinate to a feature that already has a spec: `.seed/issues/<slug>/issues/NN-<ticket-slug>.md`. For when the idea is naturally a small addition to work already spec'd, not a reason to plan a whole feature over again.

The issue tracker conventions this writes into are documented in `.claude/skills/seed/docs/issue-tracker.md`; the domain docs it reads are documented in `.claude/skills/seed/docs/domain.md`.

## Process

### 1. Settle the tier and feature slug

Pick the tier first — spec or ticket — from how the idea was described. If it's not obvious, ask.

- **Spec tier**: pick a short kebab-case feature slug (matching `.claude/skills/seed/docs/issue-tracker.md`'s one-feature-per-directory convention). If `.seed/issues/<slug>/` already exists, say so and ask whether to pick a different slug or extend that feature.
- **Ticket tier**: the named feature must already have `.seed/issues/<slug>/spec.md`. A ticket with no spec to sit under isn't a sub-tier of anything — it's a fresh feature wearing a ticket's clothes. If the feature doesn't exist yet, say so and recommend spec tier instead.

This is the only thing worth blocking on before handoff; everything else is the agent's job to go find out, not yours to decide up front.

### 2. Hand off to a background agent

Where the host has subagents, spin up a **background agent** (`general-purpose` — it needs `Write`, unlike a read-only `Explore` agent) so you keep working while it explores. Where the host lets you pick its model, give it the faster tier (Claude Code: `model: sonnet`). Give it the brief below verbatim, filling in the idea, the tier, and the slug. Otherwise follow the brief yourself, inline, in sequence, and report back to the user in step 3's terms.

Resolve the architecture document using [Architecture document](../docs/architecture-document.md); include its path or explicit absence in the brief.

<agent-brief>

You are drafting a first-cut {{spec for a feature idea / ticket for an addition to an existing feature}}, to be co-authored later — not approved, not final. Nobody is available to answer questions right now, so don't ask any; resolve what you can from the code and docs, and write down what you can't as Open Questions instead of guessing silently.

**Idea:** <the user's feature idea, verbatim>
**Tier:** <spec | ticket>
**Feature slug:** <slug>
**Architecture document:** <resolved path | absent; use the project's evident grouping>

1. **Read domain context first.** `CONTEXT.md` (or `CONTEXT-MAP.md` plus the relevant per-context `CONTEXT.md`) and any `docs/adr/` records that touch this area, per `.claude/skills/seed/docs/domain.md`. Use the project's existing vocabulary throughout — don't invent synonyms for terms the glossary already names. **Ticket tier only:** also read `.seed/issues/<slug>/spec.md` in full, and every existing file under `.seed/issues/<slug>/issues/` — the ticket must fit that spec's `## Approach` and respect its `## Out of Scope`. If the idea actually falls inside that Out of Scope, don't draft around it silently — say so as the first line of your report back; that's a conflict for the user to resolve, not yours to paper over.

2. **Explore before assuming.** Find entry points, similar existing features, and the modules this idea would touch. Ground everything you write in what you actually found — a real file, a real symbol, a real pattern — not a generic guess. If the area is genuinely greenfield, say so rather than inventing structure that isn't there. Note how the repo already groups code — by feature or by kind — so the placement question in step 5 has ground to stand on.

3. **Weigh 2-3 real approaches**, not one. For each: what it is (named after the real files/patterns it extends or introduces), how it works in 2-3 sentences, and its trade-off framed as "X at the cost of Y" — never a free lunch. Pick one to recommend, with a reason, but keep the others in the draft — the user hasn't weighed in yet, so don't make the choice invisible the way a final plan would. **Ticket tier:** keep this to a couple of sentences per approach inside `## What to build` — a ticket is one slice, not a document, so don't inflate it with the full spec-tier structure.

4. **Separate what you resolved from what you didn't.** A gray area the code can answer (does a similar feature already exist? what pattern does this repo use for X?) — go find the answer, don't ask. A gray area that's a real judgment call (priority trade-offs, scope boundaries, behavior the code doesn't already imply) — write it as an Open Question with your recommended default, so the user can accept-by-default instead of starting from zero.

5. **Write the draft.**
   - **Spec tier:** read [explore](explore.md#spec-draft-template) for the exact shape, then write to `.seed/issues/<slug>/spec.md` matching it. In the Placement section, name the feature's area and interface and the conventions it follows, grounded in what you found in step 2; don't predict folders or a module list.
   - **Ticket tier:** read [explore](explore.md#ticket-draft-template) for the exact shape. List `.seed/issues/<slug>/issues/` and pick the next unused `NN`. Set `Blocked by:` from the sibling tickets you read in step 1 — name any that genuinely gate this one, "none" only if you checked and found none do; don't leave it defaulted without checking. If this new ticket is itself a late prerequisite for an existing sibling, don't hand-edit that sibling here — flag it in your report-back (step 7) so the human applies `seed.mjs new-issue --blocks` (`.claude/skills/seed/docs/issue-tracker.md`). Set `Status: needs-triage` if any Open Questions remain, `Status: ready-for-agent` if none do — the same fully-specified-or-not distinction `.claude/skills/seed/docs/triage-labels.md` uses everywhere else. Write to `.seed/issues/<slug>/issues/<NN>-<ticket-slug>.md`.

   Either way, do not commit the draft — it's for the user to react to, not a finished artifact.

6. **Self-check before finishing.** Re-read the draft once, fresh: any `TBD`/`TODO`/"handle edge cases"/"details below"? Any Open Question that's actually answerable from the code you already read — meaning it shouldn't be an Open Question at all? Any claim not grounded in something you actually found? Fix inline before finishing — a draft with placeholders wastes the co-authoring session finding them instead of using them.

7. **Report back** (to the parent session, not the user directly): the tier, the feature slug (plus ticket number and filename for ticket tier), the recommended approach in one sentence, the count of Open Questions left, and the file path. Ticket tier: lead with the Out-of-Scope conflict from step 1 if you found one.

</agent-brief>

The exact draft shape lives in [explore](explore.md#spec-draft-template) (spec tier) and [explore](explore.md#ticket-draft-template) (ticket tier) — the agent-brief's step 5 points at whichever one matches the tier in play.

### 3. When it reports back

**Spec tier:** tell the user the slug, the file path, the recommended approach in one line, and how many Open Questions are waiting.

**Ticket tier:** tell the user the slug, the ticket number and filename, the recommended approach in one line, how many Open Questions are waiting, and any Out-of-Scope conflict the agent flagged. A conflict means the idea doesn't belong under this feature as drafted — resolve that with the user before anything else.

Either way, point at the next step — co-author the draft:

- Read it together and edit directly for small gaps, or
- Run `/seed grill` against it to interview through the Open Questions and sharpen terminology against `CONTEXT.md` — the draft gives that interview something concrete to push against instead of starting cold.

Don't commit the draft yourself. It's unreviewed until a human has looked at it.

## Ending the phase

**Spec tier:** terminal state is `## Open Questions` gone (resolved, or explicitly moved into `## Out of Scope`) and the user satisfied with `## Approach`. Commit [spec](spec.md) to the default branch — the same terminal state `/seed spec` reaches, just arrived at from exploration instead of conversation. Next phase: `/seed tickets`.

**Ticket tier:** terminal state is the same — Open Questions resolved, `Status:` reflects that (`ready-for-agent` once none remain). Commit the ticket file to the default branch — the same terminal state `/seed tickets` reaches for one ticket, just arrived at from exploration instead of a breakdown session. Next phase: `/seed implement`, straight on this ticket.

## Spec draft template

Use for **spec tier**. Write the draft to `.seed/issues/<slug>/spec.md` with [spec](spec.md)'s sections, plus `## Approach` after Solution and `## Open Questions` before Further Notes. The headings below sit one level deeper to nest under this section; write them as `##` in the file.

### Problem Statement

The problem the user is facing, from the user's perspective.

### Solution

The solution to the problem, from the user's perspective.

### Approach

**Recommended:** [Short name, referencing real files/symbols you found — or "Greenfield" if none exist to extend.]
**Why:** [1-2 sentences — what it gives, what it costs.]

#### Alternatives considered

- **[Name]** — [how it works, 2-3 sentences] — trade-off: [X at the cost of Y]
- **[Name]** — [how it works, 2-3 sentences] — trade-off: [X at the cost of Y]

### Behaviours

A numbered list of what the feature does, one rule a reviewer can check per line, each stated once in the spec, with a reason after "so that" only where a reader would not guess it. Cover every behaviour you can already see from exploration; thin coverage here is fine wherever an Open Question below still gates it.

### Seams

The seams to test the feature at. Prefer existing seams over new ones, and the highest seam possible; the fewer across the codebase, the better.

### Placement

- **Area.** The existing part of the codebase the feature belongs to.
- **Interface.** The one or two things callers use; everything else internal.
- **Conventions it follows.** The structural conventions that apply, from the resolved architecture document or the grouping exploration found.

### Implementation Decisions

Decisions the exploration already settled on how the Behaviours are built — modules to build/modify, interfaces, schema, API contracts. A decision restates no Behaviour. No file paths or code snippets (they go stale) unless a decision genuinely needs one to be unambiguous.

### Testing Decisions

What makes a good test here, which modules will be tested, and prior art — similar tests already in the codebase.

### Out of Scope

Things deliberately not covered, including anything a reasonable reader might assume is in scope.

### Open Questions

Only include this section if questions remain — omit it entirely once every question is resolved, the same way every other conditional section in this repo's docs is dropped once it has nothing to say.

- **[Question]** — recommended default: [what the exploring agent would pick and why, one sentence]. [Why this needs a human: priority trade-off / scope boundary / behavior the code doesn't already imply.]

### Further Notes

Anything else worth flagging — including which parts of this draft are firmest (grounded in strong precedent) versus shakiest (thin exploration, worth a second look).

## Ticket draft template

Use for **ticket tier**: the Issue shape `/seed tickets` writes, plus an optional `## Open Questions` section. Write the draft to `.seed/issues/<slug>/issues/<NN>-<ticket-slug>.md`, filling the placeholders.

```markdown
---
Title: <human title, no number prefix>
Status: <needs-triage | ready-for-agent — set per the brief's step 5>
Blocked by: <the sibling tickets you read in step 1 that genuinely gate this one, or "none">
---

## What to build

The end-to-end behaviour this ticket makes work, from the user's perspective. Name the recommended approach and, briefly, the alternatives you weighed — a sentence or two each, not the full spec-tier breakdown.

## Acceptance criteria

- [ ] Criterion 1
- [ ] Criterion 2

## Open Questions

Only include this section if questions remain — omit it once every question is resolved.

- **[Question]** — recommended default: [what you'd pick and why, one sentence]. [Why this needs a human.]
```
