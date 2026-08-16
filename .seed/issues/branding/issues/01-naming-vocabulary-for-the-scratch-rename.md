---
Title: Naming vocabulary for the .scratch rename
Status: resolved
Blocked by: none
---

Type: grilling

## Question

`.scratch/` is tedious to type in npm scripts (`npm run scratch:new-issue`). What should the tracker's outer tooling layer (directory, npm-script prefix, script filenames, prose mentions) be renamed to, in keeping with the "Seedling" project name — and what stays untouched?

## Answer

- `.scratch/` → `.seed/`
- npm-script prefix `scratch:*` → `seed:*` (`seed:new-issue`, `seed:validate`, `seed:index`, `seed:ui`) — verbs unchanged, only the prefix moves
- Script filenames (`scratch-new-issue.mjs`, `scratch-validate-issues.mjs`, `scratch-index.mjs`, `scratch-tracker.mjs`) rename their `scratch-` prefix to `seed-`; exact new filenames are an implementation detail for [Write one-time migration handover doc](02-write-one-time-migration-handover-doc.md)
- Prose mentions of "scratch"/".scratch" in docs (CLAUDE.md, docs/agents/issue-tracker.md, README) update to match
- `.claude/settings.json` hook paths referencing `.scratch/scripts/*` update to `.seed/scripts/*`

**Explicitly out of scope** (see map's Out of scope):

- `Feature`/`Issue` domain terms in `CONTEXT.md` stay as-is — freshly canonicalized, code load-bearing, much bigger blast radius than the outer rename
- No metaphor forced into verbs or CLI/error output — keep `new-issue`, `validate`, `index`, not `plant-issue`/`germinate`
- Mascot/visual identity and brand voice/tone — deferred, not part of this decision

Resolved live during the wayfinder charting session (grilling to name the destination doubled as resolving this ticket) — 2026-08-16.
