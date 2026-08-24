---
Title: Keep the README script table from drifting
Status: done
Blocked by: none
---

## What to build

`README.md`'s "Available scripts" table is an inventory of every npm script in this repo, and it is missing three: `seed:start` and `seed:close` (added by ticket 04, which is closed — hence this ticket rather than an amendment to it), and `seed:ui`, which drifted earlier and independently.

The table is not a duplicate of `CLAUDE.md`. They differ in job — the table says which commands exist, `CLAUDE.md` says when to reach for them — and in audience and distribution: `CLAUDE.md` ships to consumers through the manifest, `README.md` does not ship at all, and exists for someone evaluating or maintaining seedling itself. So the fix is to add the rows, not to drop the family from the table.

Adding three rows leaves the underlying problem untouched: nothing notices when the next script is added. This has now drifted twice. Close it the way the manifest's identical footgun was closed in ticket 02 — with a test that fails rather than a convention that asks for care. `scripts/lib/manifest-coverage.test.mjs` is the model: assert every script in `package.json` appears in the table, with an explicit opt-out list for any that deliberately should not, so skipping one is a visible decision rather than an omission.

The test belongs in `scripts/lib/` and stays maintainer-only, like `ticket-path-parity.test.mjs` — it is a fact about this repo's own README, and neither shipped bundle should gain a test for a file consumers never receive.

## Acceptance criteria

- [x] The README script table lists `seed:start`, `seed:close`, and `seed:ui`
- [x] A test fails when a script in `package.json` is absent from the table and not explicitly opted out
- [x] The test is maintainer-only — it does not ship through the dist manifest
- [x] `npm run format` and `npm run lint` pass
