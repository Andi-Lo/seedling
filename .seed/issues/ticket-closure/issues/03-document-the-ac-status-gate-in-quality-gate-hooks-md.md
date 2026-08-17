---
Title: Document the AC/status gate in quality-gate-hooks.md
Status: done
Blocked by: 02
---

## What to build

Update `docs/agents/quality-gate-hooks.md` to describe the new `PostToolUse` gate from ticket 02, in the same style as the existing `PostToolUse`/`Stop` entries under "What's configured" — what triggers it, what it checks, what happens when it fires. Add a note to "Reconfiguring" covering how to loosen or rescope it, matching the existing bullets for the other hooks. See [spec.md](../spec.md).

## Acceptance criteria

- [x] New gate documented under "What's configured", describing the trigger condition (edit introduces `Status: done`/`resolved`), what it checks (`seed-check-ticket.mjs`), and the failure behavior (same-turn block with reason)
- [x] "Reconfiguring" section gains a bullet for this gate (e.g. how to scope it further or loosen it to non-blocking)
- [x] Documentation accurately reflects the actual implemented behavior from ticket 02, not the original spec's proposal if anything changed during implementation
- [x] `npm run format` and `npm run lint` pass
