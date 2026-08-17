---
Title: Block Status:done/resolved edits with unchecked AC via PostToolUse hook
Status: done
Blocked by: 01
---

## What to build

A new `PostToolUse` hook entry in `.claude/settings.json`, alongside the existing ones, that uses `seed-check-ticket.mjs` (ticket 01) to stop ticket drift the moment it happens: if a `Write`/`Edit` to a `.seed/issues/*/issues/*.md` file is the one introducing a `Status: done` or `Status: resolved` line, and the resulting file still has unchecked AC boxes, the hook returns a same-turn `{"decision":"block","reason":...}` naming what's missing — the same feedback pattern the existing `Stop` gate and `.env`-block `PreToolUse` hook already use. See [spec.md](../spec.md) for the full design rationale, including why the trigger is scoped to _this specific edit_ rather than any edit to an already-drifted file.

Verify live in a session: edit a ticket's `Status:` to `done` while boxes remain unchecked and confirm the block fires with a clear reason; then check the boxes and confirm the same edit passes through.

## Acceptance criteria

- [x] New `PostToolUse` hook entry in `.claude/settings.json`, matcher `Write|Edit`, scoped to `.seed/issues/*/issues/*.md`
- [x] Fires only when the edit's own new content introduces a `Status: done` or `Status: resolved` line — not on unrelated edits to a file that's already in that state for other reasons
- [x] On match, runs `seed-check-ticket.mjs` against the resulting file and returns a blocking `decision`/`reason` when it warns
- [x] Passes through silently (`{}`) when the script reports no problem, or when the ticket has no `## Acceptance criteria` section
- [x] Manually verified in a live session (block fires, then clears once boxes are checked) — no automated test harness exists for hook behavior in this repo
- [x] `npm run format` and `npm run lint` pass
