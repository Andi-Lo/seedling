---
Title: The tracker enforces one claim at a time and a Built section at close
Status: done
Blocked by: none
---

## What to build

The tracker side of a Batch. Delivers user stories 4–6, 15–21, 34, and 59, as the spec's
Implementation Decisions "One claim at a time", "Built section", and "Docs" (the
`issue-tracker.md` half) describe them. Tested at seam 1, the ritual run end to end.

Not in the spec: the hook change rides on the existing ticket-check hook, so a `done` edit without
a Built section is blocked the same way an unticked box already is — no new hook.

## Acceptance criteria

- [x] `seed:start` on a second Issue while the session's bound Issue is open refuses and names the open Issue; re-claiming the same Issue still re-binds.
- [x] Ritual tests run start → close → start-the-next in one session against a scratch repository.
- [x] `seed:close --status done` refuses an Issue without a `## Built` section; `wontfix`, `superseded`, and `resolved` closes pass without one.
- [x] The ticket-check hook blocks the edit that sets `Status: done` on an Issue without a `## Built` section.
- [x] `seed:new-issue --blocks` works mid-Batch, pinned by a ritual test.
- [x] `issue-tracker.md` states the in-scope exception to creating Issues on the agent's own judgement and the Built section's format.
- [x] `npm run lint` and `npm run test:scripts` pass.

## Built

- `.seed/scripts/lib/seed-ritual-fixture.mjs` — tracker library, beside the ritual suites that share it; the scratch-repository fixture (repo, ticket, and child-process helpers) lifted out of `seed-ritual.test.mjs`. Test-only, `exclude`-tier in the manifest.
- `.seed/scripts/lib/seed-batch-ritual.test.mjs` — tracker library tests, a sibling of `seed-ritual.test.mjs`; the Batch-shaped ritual tests (seam 1). Split into its own file because the ritual suite was already near the 30s per-file test timeout.
- Entry point: `seed:start` refuses a second claim while the session's bound ticket is open, via `openClaimRefusal` in `.seed/scripts/lib/seed-start.mjs`.
- Entry point: `seed-check-ticket.mjs` (run by `seed:close` and by the ticket-check hook) refuses `done` without a non-empty `## Built` section, via `builtMissing` on `checkTicketAcStatus` in `.seed/scripts/lib/seed-tracker.mjs`.
- Seam: `ticketStatusReader(root)` in `.seed/scripts/lib/seed-ticket.mjs`, shared by `seed:start` and the Stop-hook session warning.
- Placement decision: the section lookup (`sectionBody`) is shared by the acceptance-criteria count and the Built check, so both now match a heading only at the start of a line rather than anywhere in the body.
- Docs: `issue-tracker.md` gains the one-claim rule, the Built requirement and format, and the in-scope re-planning exception; `quality-gate-hooks.md` names the Built check in the hook's description.
