---
Title: Tighten explore-spec's template disclosure and ticket Blocked-by wiring
Status: done
Blocked by: none
---

## What to build

A review of `skills/explore-spec/SKILL.md` (ticket 04) against `/anthropic-skills:skill-creator` and `/writing-for-agents` surfaced two real gaps, found after 04 had already closed:

1. **Disclose the two draft templates instead of inlining both.** Any single invocation reaches exactly one of `<spec-draft-template>` or `<ticket-draft-template>` — never both — yet the always-loaded body carries both regardless of tier. Split them into `skills/explore-spec/references/spec-template.md` and `skills/explore-spec/references/ticket-template.md`; have the background agent read the one matching its `Tier:` line instead of the parent session inlining both into the brief.
2. **Wire `Blocked by:` on the ticket template to the sibling-ticket reading the brief already does.** Step 1 has the agent read every existing file under `.seed/issues/<slug>/issues/` for context, but nothing tells it to use that reading to populate `Blocked by:` — it silently defaults to "none" even when a sibling ticket genuinely gates the new one. Add an explicit instruction connecting the two.

## Background

Found during a review requested after ticket 04 closed — see `.seed/issues/skills-to-grill/issues/04-build-the-explore-spec-skill.md`. Both gaps predate 04 (04 only recorded already-shipped work); neither is a shortcoming of 04's own delivery, so this is a new receipt rather than an amendment to a closed ticket.

No executable test can cover either fix — `skills/explore-spec/SKILL.md` is prose an agent reads, not code a suite runs, and none of this repo's automated gates (lint, the skills contract check, the skills-mirror test) check a skill's semantic instructions. Verification is by inspection: read the resulting file structure and confirm the disclosure split and the Blocked-by instruction are both in place, then run the existing structural gates to confirm nothing broke.

## Acceptance criteria

- [x] `skills/explore-spec/references/spec-template.md` and `.../ticket-template.md` exist, and `SKILL.md`'s agent-brief step 5 points the background agent at the one matching its tier instead of inlining both
- [x] The ticket-tier brief explicitly instructs the agent to set `Blocked by:` from the sibling tickets it read in step 1, not leave it defaulted
- [x] `.claude/skills/explore-spec/` mirrors the change via `npm run skills:sync`
- [x] `npm run format`, `npm run lint`, the skills contract check, and `npm run test:scripts` all pass
