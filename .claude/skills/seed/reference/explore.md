# Explore → Spec

Use this before `/seed grill`, when the user has an idea but lacks the domain knowledge to answer questions about it. A background agent explores the codebase and docs, weighs approaches, and writes a first-cut draft for the user to react to.

It writes at the tracker's two tiers (`.claude/skills/seed/docs/issue-tracker.md`):

- **Spec tier** — a whole feature, new or existing: `.seed/issues/<slug>/spec.md`.
- **Ticket tier** — one small addition to a feature that already has a spec: `.seed/issues/<slug>/issues/NN-<ticket-slug>.md`.

`.claude/skills/seed/docs/domain.md` documents the domain docs it reads.

## Process

### 1. Settle the tier and feature slug

Pick the tier from how the user described the idea; ask if it is unclear. Block on nothing else before handoff.

- **Spec tier**: pick a short kebab-case feature slug. If `.seed/issues/<slug>/` exists, say so and ask whether to pick another slug or extend that feature.
- **Ticket tier**: the feature must already have `.seed/issues/<slug>/spec.md`. If it has none, say so and recommend spec tier.

### 2. Hand off to a background agent

Where the host has subagents, start a **background agent** (`general-purpose`, since it needs `Write`; not a read-only `Explore` agent) and keep working. Where the host lets you pick its model, give it the faster tier (Claude Code: `model: sonnet`). Give it the brief below verbatim, filling in the idea, tier, and slug. Otherwise follow the brief yourself, inline, in sequence, and report to the user per step 3.

Resolve the architecture document and the ADR directory using [Architecture sources](../docs/architecture-document.md); include each path or explicit absence in the brief.

<agent-brief>

You are drafting a first-cut {{spec for a feature idea / ticket for an addition to an existing feature}} for later co-authoring. Nobody can answer questions now: resolve what you can from the code and docs, and write the rest as Open Questions instead of guessing.

**Idea:** <the user's feature idea, verbatim>
**Tier:** <spec | ticket>
**Feature slug:** <slug>
**Architecture document:** <resolved path | absent; use the project's evident grouping>
**ADR directory:** <resolved path | absent>

1. **Read domain context first.** Read `CONTEXT.md` (or `CONTEXT-MAP.md` plus the relevant per-context `CONTEXT.md`) and any ADR on this area in the ADR directory above, per `.claude/skills/seed/docs/domain.md`, plus each `AGENTS.md` or `CLAUDE.md` in the folders the idea touches and their ancestors. Use the glossary's terms; invent no synonyms. **Ticket tier only:** also read `.seed/issues/<slug>/spec.md` in full and every file under `.seed/issues/<slug>/issues/`. The ticket must fit the spec's `## Approach` and respect its `## Out of Scope`. If the idea falls inside Out of Scope, state that conflict as the first line of your report back.

2. **Explore before assuming.** Find entry points, similar features, and the modules this idea touches. Ground every claim in a real file, symbol, or pattern. If the area is greenfield, say so. Note whether the repo groups code by feature or by kind, for step 5's placement.

3. **Weigh 2-3 real approaches.** For each: a name drawn from the real files or patterns it extends or introduces, how it works in 2-3 sentences, and its trade-off as "X at the cost of Y". Recommend one with a reason and keep the others in the draft. **Ticket tier:** give each approach a couple of sentences inside `## What to build`.

4. **Separate what you resolved from what you didn't.** Answer from the code any gray area the code can settle. Write a real judgment call (priority trade-off, scope boundary, behavior the code doesn't imply) as an Open Question with your recommended default.

5. **Write the draft.**
   - **Spec tier:** write `.seed/issues/<slug>/spec.md` in the shape of [explore](explore.md#spec-draft-template). In Placement, name the feature's area, interface, and the conventions it follows, grounded in step 2; predict no folders or module list.
   - **Ticket tier:** use the shape of [explore](explore.md#ticket-draft-template). List `.seed/issues/<slug>/issues/` and take the next unused `NN`. Set `Blocked by:` to the sibling tickets from step 1 that gate this one, or "none" once you have checked. If this ticket is a prerequisite for an existing sibling, leave that sibling unedited and flag it in step 7 so the human runs `seed.mjs new-issue --blocks` (`.claude/skills/seed/docs/issue-tracker.md`). Set `Status: needs-triage` if Open Questions remain, else `Status: ready-for-agent` (`.claude/skills/seed/docs/triage-labels.md`). Write to `.seed/issues/<slug>/issues/<NN>-<ticket-slug>.md`.

   Do not commit the draft.

6. **Self-check before finishing.** Re-read the draft once and fix inline: any `TBD`/`TODO`/"handle edge cases"/"details below", any Open Question the code you read already answers, any claim not grounded in what you found.

7. **Report back** to the parent session: the tier, the feature slug (plus ticket number and filename for ticket tier), the recommended approach in one sentence, the count of Open Questions left, and the file path. Ticket tier: lead with any Out-of-Scope conflict from step 1.

</agent-brief>

### 3. When it reports back

**Spec tier:** tell the user the slug, the file path, the recommended approach in one line, and the number of Open Questions.

**Ticket tier:** tell the user the slug, the ticket number and filename, the recommended approach in one line, the number of Open Questions, and any Out-of-Scope conflict. Resolve a conflict with the user before anything else.

Then point at co-authoring the draft:

- Read it together and edit small gaps directly, or
- Run `/seed grill` against it to work through the Open Questions and sharpen terms against `CONTEXT.md`.

Don't commit the draft until a human has reviewed it.

## Ending the phase

**Spec tier:** done when `## Open Questions` is gone (resolved, or moved into `## Out of Scope`) and the user accepts `## Approach`. Commit [spec](spec.md) to the default branch. Next phase: `/seed tickets`.

**Ticket tier:** done when the Open Questions are resolved and `Status:` reflects it (`ready-for-agent` once none remain). Commit the ticket file to the default branch. Next phase: `/seed implement` on this ticket.

## Spec draft template

Use for **spec tier**. Write the draft to `.seed/issues/<slug>/spec.md` with [spec](spec.md)'s template, plus `## Approach` after Solution and `## Open Questions` before Further Notes, both shaped below. Behaviours may stay thin wherever an Open Question still gates them. Further Notes names the firmest parts of the draft (grounded in strong precedent) and the shakiest (thin exploration, worth a second look). The headings below sit one level deeper to nest under this section; write them as `##` in the file.

### Approach

**Recommended:** [Short name, referencing real files/symbols you found — or "Greenfield" if none exist to extend.]
**Why:** [1-2 sentences — what it gives, what it costs.]

#### Alternatives considered

- **[Name]** — [how it works, 2-3 sentences] — trade-off: [X at the cost of Y]
- **[Name]** — [how it works, 2-3 sentences] — trade-off: [X at the cost of Y]

### Open Questions

Only include this section if questions remain — omit it entirely once every question is resolved, the same way every other conditional section in this repo's docs is dropped once it has nothing to say.

- **[Question]** — recommended default: [what the exploring agent would pick and why, one sentence]. [Why this needs a human: priority trade-off / scope boundary / behavior the code doesn't already imply.]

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
