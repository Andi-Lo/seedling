---
Title: Add wayfinder ticket scaffolding to seed-new-issue.mjs
Status: ready-for-agent
Blocked by: none
---

## What to build

Add a `--type <research|prototype|grilling|task>` flag to `.seed/scripts/seed-new-issue.mjs`. When passed, the scaffolded file uses the wayfinder ticket shape instead of the `to-tickets` shape:

```
---
Title: <title>
Status: <derived or --status override>
Blocked by: <blocked-by or "none">
---

Type: <research|prototype|grilling|task>

## Question

TODO
```

Default `Status:` (only applied when `--status` isn't also passed):

- `research` → `ready-for-agent`
- `prototype`, `grilling`, `task` → `needs-triage`

Omitting `--type` keeps today's behavior (the `## What to build` / `## Acceptance criteria` body, `needs-triage` default) unchanged — this is additive, not a breaking change to existing `to-tickets` usage.

## Acceptance criteria

- [ ] `node .seed/scripts/seed-new-issue.mjs <feature> "<title>" --type research` scaffolds a file with `Type: research`, `## Question`, and `Status: ready-for-agent`
- [ ] `node .seed/scripts/seed-new-issue.mjs <feature> "<title>" --type grilling` scaffolds `Status: needs-triage`
- [ ] `--type task --status ready-for-agent` overrides the type-derived default (covers the AFK-task case)
- [ ] An invalid `--type` value fails with a clear error, same pattern as the existing invalid `--status` check
- [ ] Existing `to-tickets`-style invocations (no `--type`) are unaffected — covered by a regression test
- [ ] `npm run test:scripts` passes, including new tests for the `--type` flag
