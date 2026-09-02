---
Title: Add seedling migrate claude-md
Status: ready-for-agent
Blocked by: 10
---

## What to build

The one command in this feature that rewrites a consumer-owned file, and therefore the one the consumer runs themselves: `seedling migrate claude-md` removes the seedling sections from a legacy `CLAUDE.md` and leaves everything else byte-for-byte, so the cleanup is a reviewable `git diff` rather than hand surgery.

- The sections to remove are matched against the shipped `CLAUDE.md` text at the previously pinned version — read from the installed package before the bump, the same way `backfill-base` (ticket 08) reads the installed version — not against a hard-coded heading list, so a consumer who bumped several releases at once still matches the version they actually received.
- Everything outside those sections is left untouched: the consumer's own headings, blank lines, trailing newline.
- Idempotent: on a `CLAUDE.md` with no seedling sections left it reports nothing to do and writes nothing.
- Opt-in only. Apply's role (ticket 10) is to notice and hint; it never runs this.

This follows the shape the spec sets for every migration — a named command, consumer-run, idempotent, reporting what it changed, leaving the result for `git diff` — and the distribution ADR's rejection of automatic apply on install, applied one level down.

## Acceptance criteria

- [ ] On a `CLAUDE.md` holding the seedling sections from the installed version plus the consumer's own sections before and after them, the command removes exactly the seedling sections and the consumer's sections are byte-identical, trailing newline included
- [ ] On a `CLAUDE.md` whose seedling sections were lightly edited by the consumer, the command leaves the file alone and names the sections it could not match, rather than removing a near-match
- [ ] On a `CLAUDE.md` with no seedling sections, the command reports nothing to do and does not write the file
- [ ] The command reports each section it removed by heading
- [ ] Apply still never invokes the migration, and the `migrate` hint from ticket 10 stops printing once the sections are gone
- [ ] The README's update instructions name the command as the follow-up to the hint
