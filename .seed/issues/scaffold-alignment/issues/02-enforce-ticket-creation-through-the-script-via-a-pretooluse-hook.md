---
Title: Enforce ticket creation through the script via a PreToolUse hook
Status: ready-for-agent
Blocked by: 01
---

## What to build

Add a `PreToolUse` hook (matcher `Write`) to `.claude/settings.json` that hard-denies creating a **new** file at `.seed/issues/*/issues/*.md` — i.e. the target path doesn't already exist on disk when the tool call fires. The denial message points at `.seed/scripts/seed-new-issue.mjs` (mention the `--type` flag from [Add wayfinder ticket scaffolding to seed-new-issue.mjs](01-add-wayfinder-ticket-scaffolding-to-seed-new-issue-mjs.md) so the message covers both `to-tickets` and `wayfinder` ticket creation).

Editing an *existing* ticket file (the normal claim/resolve workflow — flipping `Status:`, appending `## Answer`) must NOT be blocked: the hook only fires on `Write` to a path that doesn't yet exist, matching the pattern already used for `.env` file protection in the same `PreToolUse` block.

## Acceptance criteria

- [ ] Using the `Write` tool to create a brand-new file at `.seed/issues/<feature>/issues/<NN>-<slug>.md` is denied, with a message naming `seed-new-issue.mjs`
- [ ] Using `Write` to overwrite an *existing* ticket file still succeeds
- [ ] Using `Edit` on an existing ticket file (e.g. setting `Status: claimed`) still succeeds
- [ ] Creating `.seed/issues/<feature>/map.md` or `.seed/issues/<feature>/spec.md` via `Write` is unaffected (glob only matches `issues/*/issues/*.md`)
- [ ] `.claude/settings.json` remains valid JSON
