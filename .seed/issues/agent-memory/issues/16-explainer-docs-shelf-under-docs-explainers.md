---
Title: Explainer docs shelf under docs/explainers
Status: done
Blocked by: none
---

## What to build

A home for human-facing explanation documents — the genre the `/explain` skill produces (why a
feature exists, a mental model of how the pieces fit, a hands-on walkthrough). The repo's existing
doc surfaces each serve a different job: `docs/agents/*.md` is operational reference for agents,
`docs/adr/` records decisions, `CONTEXT.md` is a glossary, `docs/WORKFLOW.md` is the one human
tutorial. Explainers currently evaporate into scratchpad files; give them a shelf.

The shelf is `docs/explainers/<feature-or-subsystem-slug>.md`, governed by two rules that keep it
healthy without adding maintenance duty:

1. **An explainer is a snapshot, not an authority.** Each carries a one-line header naming the
   commit and date it was written at, and links to the living reference (the relevant
   `docs/agents/*.md` page, the spec). When they disagree, the reference wins. Nobody owes an
   explainer updates — the quality gates don't police prose, and the why/mental-model content ages
   slowly anyway.
2. **The pipeline feeds it.** `/explain`'s save step offers to commit the doc onto this shelf
   (with the snapshot header) instead of leaving it only in the session artifacts folder.

The agent-memory explainer written at the end of the tickets 10–14 batch becomes the founding
entry. Its overlap with `docs/agents/memory.md` is intentional — same subject, different audience
and genre.

## Acceptance criteria

- [x] `docs/explainers/README.md` defines the genre and both rules above: what an explainer is,
      the snapshot header format, and that the living reference/spec is authoritative on conflict
- [x] `docs/explainers/agent-memory.md` committed as the first entry — the delivered explain doc
      for the agent-memory feature, with the snapshot header added
- [x] `skills/explain/SKILL.md` step 5 ("Save and hand off") offers saving the doc as
      `docs/explainers/<slug>.md` with the snapshot header, alongside the existing
      session-artifacts write; `.claude/skills/` mirror regenerated via `npm run skills:sync`
- [x] README `## Documentation` section links the shelf in the existing list style
- [x] `docs/agents/domain.md` names the genre in a short paragraph pointing at
      `docs/explainers/README.md`, so agents don't mistake explainers for reference they should
      keep current
- [x] Quality gates pass (`npm run format`, `npm run lint`, `npm run test:scripts`)
