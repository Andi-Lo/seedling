---
Title: Trim the five pre-existing comment essays the comment-ratio sweep asserts
Status: ready-for-agent
Blocked by: none
---

## What to build

The comment-ratio gate (`comment-ratio-gate` spec, tickets 01-02) sweeps every `.mjs` under `.claude/` and `.seed/scripts/` in `.claude/hooks/lib/comment-ratio.test.mjs` and asserts these five runs as the expected blocked set, because they predate the gate and trimming them was not that feature's job:

- `.claude/skills/skill-reviewer-and-enhancer/scripts/apply-fixes.mjs:27-37` (11 comment lines over 3 code lines)
- `.seed/scripts/lib/seed-close.mjs:86-98` (13 over 2)
- `.seed/scripts/lib/seed-memory-validate.mjs:127-141` (15 over 3)
- `.seed/scripts/lib/seed-tracker.mjs:483-497` (15 over 2)
- `.seed/scripts/seed-close.mjs:96-104` (9 over 2)

Rewrite each to the why it carries, per `.claude/skills/code-comments/SKILL.md`: keep the external constraint or rejected alternative, drop the ticket-history narrative. Once the gate is registered in `.claude/settings.json`, an agent's own Edit to any of these files is blocked until the run is trimmed, so this ticket also unblocks routine work in them.

## Acceptance criteria

- [ ] Each of the five runs above is at most 5 comment lines and still names the non-obvious constraint the original carried.
- [ ] `expectedBlocked` in `.claude/hooks/lib/comment-ratio.test.mjs` is empty, and the sweep test still passes.
- [ ] `npm run lint` and `npm run test:scripts` pass.
