---
Title: The tracker enforces one claim at a time and a Built section at close
Status: ready-for-agent
Blocked by: none
---

## What to build

The tracker side of a Batch. Delivers user stories 4–6, 15–21, 34, and 59, as the spec's
Implementation Decisions "One claim at a time", "Built section", and "Docs" (the
`issue-tracker.md` half) describe them. Tested at seam 1, the ritual run end to end.

Not in the spec: the hook change rides on the existing ticket-check hook, so a `done` edit without
a Built section is blocked the same way an unticked box already is — no new hook.

## Acceptance criteria

- [ ] `seed:start` on a second Issue while the session's bound Issue is open refuses and names the open Issue; re-claiming the same Issue still re-binds.
- [ ] Ritual tests run start → close → start-the-next in one session against a scratch repository.
- [ ] `seed:close --status done` refuses an Issue without a `## Built` section; `wontfix`, `superseded`, and `resolved` closes pass without one.
- [ ] The ticket-check hook blocks the edit that sets `Status: done` on an Issue without a `## Built` section.
- [ ] `seed:new-issue --blocks` works mid-Batch, pinned by a ritual test.
- [ ] `issue-tracker.md` states the in-scope exception to creating Issues on the agent's own judgement and the Built section's format.
- [ ] `npm run lint` and `npm run test:scripts` pass.
