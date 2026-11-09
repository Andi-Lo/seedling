---
Title: A lesson arrives when the agent touches its file
Status: done
Blocked by: 02
---

## What to build

The spec's "Path triggers" and "The Shown-lesson record" (user stories 8–14, 29): the full lesson reaches the agent when it reads, edits, or writes a file the lesson's `paths` match, and every lesson shown in full is recorded.

What the spec does not say:

- **The bound ticket comes from the session store `start` writes,** looked up by the hook's session id at the moment the lesson is shown, so two claims in one session each own their own lessons.
- **The `inactive` check sits after the tool-name filter** and before any read of the log, so a `Bash` call never touches memory.

## Acceptance criteria

- [x] A `PreToolUse` payload for `Read`, `Edit`, `MultiEdit`, or `Write` on a file a live lesson's `paths` match returns that lesson in `additionalContext` — label, full content, and one line naming the `applied` and `wrong` verdict lines — with no `permissionDecision`.
- [x] The same agent in the same session gets each lesson once; a subagent (a payload with `agent_id`) gets a lesson its parent already saw; a `SessionStart` with `source` `compact` or `clear` re-arms the main agent's triggers.
- [x] Matches are added in catalog order until the next would cross 9,000 characters; the rest are listed as catalog lines with `seed.mjs lesson`.
- [x] A file outside the repository or under `.seed/memory/` triggers nothing; with memory `inactive`, nothing is returned and nothing written.
- [x] Every lesson shown — by the hook or by `seed.mjs lesson <id8>` — is recorded in `.seed/.local/recall.json` with its id, time, session, agent, bound ticket (or none), and how it arrived; entries older than 14 days are pruned.
- [x] `toHookEvent` passes on the payload's `agent_id` and `source`.
- [x] `docs/memory.md` describes Path triggers and the Shown-lesson record.
- [x] Unit tests cover matching, once per agent, re-arming, the budget, and ticket attribution across two claims; `dispatch.integration.test.mjs` covers the hook end to end, including `inactive`.

## Built

- `.claude/skills/seed/scripts/memory/recall.mjs` — the Shown-lesson record (`alreadyShown`, `recordShown`, `rearm`, `prune`, `shownForTicket`) and the Path trigger's decision, `planRecall`, pure apart from `readRecall`/`writeRecall`, as `state.mjs` owns its marker reader. Test beside it.
- Entry point: a `lesson recall` entry in `hooks/registry.mjs` on `PreToolUse` and `SessionStart`. It tests the tool name first, then the path, then the memory state, and writes `recall.json` only when the record changed. On `SessionStart` it re-arms the main agent for `compact` and `clear` only; a resumed session keeps its context.
- Placement decision — idempotency: ARCHITECTURE.md requires a hook to give the same decision and side effects when run twice, and "once per session" alone would answer a repeated event differently. A showing is recorded with the payload's `tool_use_id`, and a showing under the same id does not count as earlier, so a repeat gets the same lesson and writes nothing. Re-arming marks showings `rearmed` rather than deleting them, which repeats cleanly and keeps them for close. A payload without `tool_use_id` (pi's) gets strict once-per-session.
- `toHookEvent` gains `agentId`, `toolUseId`, and `source`; `session.mjs` gains `boundTicket`, the open ticket a session holds.
- `seed.mjs lesson <id8>` records its showing with `via: 'lesson'`.
- `docs/memory.md` gains "Path triggers" and "The Shown-lesson record".
- Lesson b431008e applied: `recall.mjs` and `recall.test.mjs` were intent-added before the suite ran.
