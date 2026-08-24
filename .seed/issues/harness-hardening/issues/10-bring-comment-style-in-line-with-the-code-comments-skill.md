---
Title: Bring comment style in line with the code-comments skill
Status: ready-for-agent
Blocked by: 09
---

## What to build

The `code-comments` Skill seedling ships says the default is zero comments, that a why-comment earns its line only by carrying something the code cannot, and that a paragraph where a clause would do is the failure mode. The code added by tickets 04 and 06–08 does not follow it, because no session working on seedling could load it (ticket 09).

The pattern is narration: comments that recount how the code came to be rather than what a reader needs to change it correctly. One example, since removed, opened a test file by recounting that the table had drifted twice and when. The same shape recurs across the ritual scripts and their tests.

Where it is worst, by share of file:

- `.claude/hooks/lib/paths.mjs` — 11 comment lines in a 20-line file
- `.seed/scripts/lib/seed-ticket.mjs` — 7 of 29
- `scripts/lib/ticket-path-parity.test.mjs` — 11 of 60
- `.seed/scripts/lib/seed-session.mjs` — 17 of 104
- `.seed/scripts/seed-close.mjs` — 12 of 124

Trim to what each comment carries. The rejected-alternative notes are legitimate under the Skill and should survive as a clause, not a paragraph: why `paths.mjs` deliberately duplicates a pattern instead of importing across bundles, why `stageAll` drops an already-ignored path, why the checker runs against the file on disk. Delete what only narrates.

This is deliberately not a rewrite of every comment in the repo — the scope is the code those tickets added, where the drift came from one cause and has one fix.

## Acceptance criteria

- [ ] Comments in the files listed above carry a constraint, an invariant, a workaround, or a rejected alternative — nothing that only narrates how the code got here
- [ ] Rejected-alternative and cross-bundle-duplication notes survive in trimmed form, since the Skill sanctions them
- [ ] No comment describes behaviour the adjacent code no longer has
- [ ] The full script suite still passes, and no test's meaning depends on a deleted comment
- [ ] `npm run format` and `npm run lint` pass
