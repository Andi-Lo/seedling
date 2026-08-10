---
Title: Inline expand with rendered body, blocked-by linking, and comments
Status: ready-for-agent
Blocked by: 01
---

## What to build

Clicking a row in the list (from ticket 01) expands it in place — no
navigation, no separate page/panel. The generator (ticket 01) already
splits each issue's body into a description portion and a comments portion
on the `## Comments` heading; this ticket renders both, client-side, via
`marked` imported from `/vendor/marked/` (already wired up in ticket 01's
server).

Expanded view always shows, in order:

1. Rendered markdown description
2. A `Blocked by: <value>` line — always shown, even when the value is
   `"none"`. Apply best-effort link parsing: extract bare or prefixed issue
   numbers from the text (e.g. `03`, `#03`, `ticket 03`, `03, 05`); for each
   number, link to that issue within the **same feature** if a matching
   `NN-*.md` file exists in `data.json`; anything that doesn't resolve
   falls back to plain text (no broken links, no throwing on unparseable
   text).
3. A `Comments` section — always shown, rendered markdown, with a
   "(none yet)" placeholder when the comments portion is empty.

Full spec: `.scratch/scratch-ui/spec.md`.

## Acceptance criteria

- [ ] Clicking a row expands it inline in the list (no page navigation)
- [ ] Clicking an expanded row's header collapses it back
- [ ] Description markdown renders via `marked` (headings, lists, code
      blocks, links all render, not just plain text)
- [ ] `Blocked by:` line always shown, including the literal `"none"` case
- [ ] Bare/prefixed issue-number references in `Blocked by` resolve to
      working links when a same-feature issue with that number exists
- [ ] Unresolvable `Blocked by` text renders as plain text, no errors
- [ ] `Comments` section always shown; renders markdown when present,
      shows "(none yet)" placeholder when empty
