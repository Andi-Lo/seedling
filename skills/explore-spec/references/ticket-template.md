# Ticket draft template

Use for **ticket tier**. Matches `/to-tickets`'s local ticket template, plus an optional Open Questions section this repo's other draft templates already use the same way. Write the draft to `.seed/issues/<slug>/issues/<NN>-<ticket-slug>.md` matching this shape exactly.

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
