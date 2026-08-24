---
Title: Reconcile ticket and Issue as the canonical term
Status: ready-for-agent
Blocked by: none
---

## What to build

Two words name one concept across the repo, and the docs disagree with the glossary.

`CONTEXT.md` canonicalises the term as **Issue**, and the machinery agrees: `.seed/issues/`, `seed:new-issue`, `INDEX.md`. Prose goes the other way — `docs/WORKFLOW.md` says "ticket" 89 times and "issue" 15. `CONTEXT.md`'s own entry hedges, opening the **Issue** definition with "A single ticket file".

Pick one term and make the repo agree. Either promote "ticket" to canonical in `CONTEXT.md` and accept that the paths and script names keep the older word, or keep **Issue** canonical and record "ticket" as an accepted prose synonym so the two readings stop competing.

Renaming the directories or the `seed:*` script names is out of scope — that is a migration, not a terminology decision.

Found during a `/clean-english` review of `docs/WORKFLOW.md` (finding 9 of 10; the other nine landed in the clean-english pass on that file). Pre-existing, so it gets its own ticket rather than riding along.

## Acceptance criteria

- [ ] `CONTEXT.md` names one canonical term for the concept, with no hedge inside the definition
- [ ] If "ticket" stays in prose, `CONTEXT.md` records it as an accepted synonym under the canonical entry
- [ ] `docs/WORKFLOW.md` and `docs/agents/issue-tracker.md` use the canonical term consistently, or use the recorded synonym deliberately
- [ ] `npm run lint` and `npm run test:scripts` pass
