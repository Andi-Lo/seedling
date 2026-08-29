---
Title: Build the /explore-spec skill
Status: done
Blocked by: none
---

## What to build

Add `/explore-spec`: an alternative entry into `/grill-with-docs` for when you don't know the domain well enough yet to be usefully interviewed. A background agent explores the codebase and existing docs, weighs 2-3 implementation approaches, recommends one while keeping the alternatives visible, and hands back a first-cut draft to co-author instead of approve outright.

It writes at two tiers, matching the tracker's own hierarchy: **spec tier**, a whole feature at `.seed/issues/<slug>/spec.md`; and **ticket tier**, one ticket subordinate to a feature that already has a spec, at `.seed/issues/<slug>/issues/NN-<ticket-slug>.md` — for when the idea is a small addition to already-spec'd work, not a reason to plan a whole feature over again.

## Background

Reached via `/anthropic-skills:skill-creator`, prompted by wanting a spec-plan-style skill (seen in an external `pilot-shell` reference repo) fitted to this repo's own pipeline, on 2026-08-29. The problem it answers: "I often don't have enough domain knowledge to come up with an implementation plan for a feature, but want an agent to explore and hand back something I can co-author."

## Key decisions and the reasoning behind them

- **Positioned as an alternative entry into `/grill-with-docs`**, not a new pipeline phase and not a replacement for `/to-spec` — it produces the same `spec.md` artifact `/to-spec` would, just arrived at by exploration instead of conversation.
- **Runs as a background agent** (`general-purpose`, for `Write` access), matching `/research`'s pattern, so the user keeps working while it explores rather than sitting through a synchronous stand-in for an interview.
- **Output is the draft `spec.md` directly**, not a separate pre-spec exploration document — one artifact to react to, not two documents to reconcile.
- **The agent recommends one approach but keeps the alternatives visible** in the draft rather than picking silently — the user hasn't weighed in yet, so the choice stays overridable.
- **Validated with a live, isolated dogfood run** on a throwaway branch (`try/explore-spec-dogfood`) before merging — confirmed grounded claims, real trade-off framing, well-formed Open Questions, and no placeholders. The dogfood's own draft output (`ticket-dependency-graph/spec.md`) was discarded per the user's choice; only the skill and its documentation landed on `master`.
- **Extended to a ticket tier**, one level below spec tier, after the user pointed out a real gap: sometimes the idea needing this same grounding is a small addition to an existing, already-spec'd feature, not a reason to plan an entire feature from scratch. Ticket tier requires the named feature to already have a `spec.md` — a ticket with no spec to sit under isn't a sub-tier of anything. Rejected the alternative of letting it create a bare feature directory with no spec: every feature directory in this tracker has a `spec.md`, and a spec-less one would need new handling in `seed-index.mjs` and everywhere else that assumption holds, for a fork that doesn't need it.
- **Ticket-tier drafts check the idea against the parent spec's `## Out of Scope`** before drafting around it, and lead the report-back with any conflict found — a real scope collision is the user's call, not something to paper over.
- **Ticket-tier `Status:` reflects whether Open Questions remain**: `needs-triage` if any do, `ready-for-agent` if none do — the same fully-specified-or-not distinction `docs/agents/triage-labels.md` uses everywhere else.

## Design

`skills/explore-spec/SKILL.md` (mirrored to `.claude/skills/explore-spec/SKILL.md` via `npm run skills:sync`) plus `skills/explore-spec/agents/openai.yaml` declaring `allow_implicit_invocation: false` — harness-coupled and side-effecting, matching `to-spec`, `grill-with-docs`, and `wayfinder`.

1. **Settle the tier and feature slug** — spec or ticket, picked from how the idea was described; ask if it isn't clear.
2. **Hand off to a background agent** with a fixed brief: read domain context (`CONTEXT.md`/`CONTEXT-MAP.md`, relevant ADRs) first; for ticket tier, also read the parent spec and every sibling ticket. Explore before assuming — ground every claim in a real file, symbol, or pattern found, or say the area is genuinely greenfield. Weigh 2-3 real approaches, recommend one, keep the rest visible in the draft. Separate what the code already answers from genuine judgment calls, writing the latter as Open Questions with a recommended default. Write the draft — spec template or ticket template, matching tier — without committing it. Self-check for placeholders and ungrounded claims before finishing. Report back to the parent session, not the user directly.
3. **When it reports back** — tell the user the slug (plus ticket number and filename for ticket tier), the recommended approach, the Open Questions count, and any Out-of-Scope conflict (ticket tier). Point at co-authoring next: read and edit the draft directly, or run `/grill-with-docs` against it to interview through the Open Questions.
4. **Ending the phase** — Open Questions resolved (or explicitly moved into Out of Scope), user satisfied with the Approach, draft committed to the default branch. Next phase: `/to-tickets` for spec tier, or straight to `/implement` for ticket tier, since the ticket already exists.

Also updated `skills/ask-matt/SKILL.md` (the router) and `docs/WORKFLOW.md` to document `/explore-spec` as the on-ramp for "don't know the domain well enough yet" — both edited applying `/clean-english`'s rules.

## Out of scope

- **A spec-less ticket tier.** Ticket tier only attaches to a feature that already has a `spec.md`; it never creates a bare feature directory with just an `issues/` folder.
- **Auto-committing the draft.** Both tiers hand back an unreviewed draft; the skill never commits it itself.
- **Interviewing the user.** The background agent resolves what it can and writes down what it can't as Open Questions; it never pauses to ask mid-exploration, since nobody is available to answer while it runs in the background.
- **Replacing `/to-spec` or `/to-tickets`.** Both remain the synthesis-from-conversation and breakdown-from-spec paths respectively; this skill is a third way in, not a replacement for either.

## Acceptance criteria

- [x] `skills/explore-spec/SKILL.md` and `skills/explore-spec/agents/openai.yaml` exist, covering both spec tier and ticket tier
- [x] `.claude/skills/explore-spec/` mirrors the above via `npm run skills:sync`
- [x] `skills/ask-matt/SKILL.md` and `docs/WORKFLOW.md` document `/explore-spec` as an on-ramp into `/grill-with-docs`
- [x] Live dogfood run on an isolated branch validated spec-tier output before merge
- [x] `npm run format`, `npm run lint`, the skills contract check, and `npm run test:scripts` all pass

## Comments

`skills/explore-spec/SKILL.md` was built and merged to master directly (`b74bb57`, spec tier; a follow-up commit for ticket tier) without ever running `seed:start`/`seed:close` on a tracked ticket — this closure formalizes that work retroactively, after the fact, at the user's request to leave a record of what shipped.

No gaps surfaced this time — spec tier was already validated by a live dogfood run before merge, and ticket tier was reviewed inline before landing. This ticket exists purely as a receipt.
