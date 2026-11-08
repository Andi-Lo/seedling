---
Title: A lesson arrives when the agent touches its file
Status: ready-for-agent
Blocked by: 02
---

## What to build

The spec's "Path triggers" and "The Shown-lesson record" (user stories 8–14, 29): the full lesson reaches the agent when it reads, edits, or writes a file the lesson's `paths` match, and every lesson shown in full is recorded.

What the spec does not say:

- **The bound ticket comes from the session store `start` writes,** looked up by the hook's session id at the moment the lesson is shown, so two claims in one session each own their own lessons.
- **The `inactive` check sits after the tool-name filter** and before any read of the log, so a `Bash` call never touches memory.

## Acceptance criteria

- [ ] A `PreToolUse` payload for `Read`, `Edit`, `MultiEdit`, or `Write` on a file a live lesson's `paths` match returns that lesson in `additionalContext` — label, full content, and one line naming the `applied` and `wrong` verdict lines — with no `permissionDecision`.
- [ ] The same agent in the same session gets each lesson once; a subagent (a payload with `agent_id`) gets a lesson its parent already saw; a `SessionStart` with `source` `compact` or `clear` re-arms the main agent's triggers.
- [ ] Matches are added in catalog order until the next would cross 9,000 characters; the rest are listed as catalog lines with `seed.mjs lesson`.
- [ ] A file outside the repository or under `.seed/memory/` triggers nothing; with memory `inactive`, nothing is returned and nothing written.
- [ ] Every lesson shown — by the hook or by `seed.mjs lesson <id8>` — is recorded in `.seed/.local/recall.json` with its id, time, session, agent, bound ticket (or none), and how it arrived; entries older than 14 days are pruned.
- [ ] `toHookEvent` passes on the payload's `agent_id` and `source`.
- [ ] `docs/memory.md` describes Path triggers and the Shown-lesson record.
- [ ] Unit tests cover matching, once per agent, re-arming, the budget, and ticket attribution across two claims; `dispatch.integration.test.mjs` covers the hook end to end, including `inactive`.

## Built
