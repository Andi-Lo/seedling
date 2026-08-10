---
Title: Search bar with token filtering
Status: ready-for-agent
Blocked by: 01
---

## What to build

A search bar above the issue list (from ticket 01) that filters the visible
rows live as you type, supporting these tokens in any combination, plus
free text:

- `status:<value>` — exact or partial match against the 9
  `VALID_STATUSES` values
- `feature:<slug>` — exact match against the feature directory slug
- `blocked:yes` / `blocked:no` — whether the issue's `Blocked by` value is
  anything other than `"none"`
- remaining free text (anything not matching a token) — substring match
  against title + body

Implement filtering as a pure function separate from DOM code (parse query
→ predicate → filter `data.json` entries), and rebuild the list through the
existing single `render(state)` pattern from ticket 01 rather than ad hoc
DOM patches — this is the specific thing being guarded against per the
spec's "avoid vanilla-JS spaghetti" decision.

Full spec: `.scratch/scratch-ui/spec.md`.

## Acceptance criteria

- [ ] Typing free text filters rows by substring match on title/body
- [ ] `status:ready-for-agent` (and other valid status values) filters to
      matching status only
- [ ] `feature:<slug>` filters to that feature only
- [ ] `blocked:yes` shows only issues whose `Blocked by` isn't `"none"`;
      `blocked:no` shows only issues whose `Blocked by` is `"none"`
- [ ] Tokens combine (e.g. `status:needs-info feature:scratch-ui` narrows
      by both)
- [ ] Filtering respects the active Open/Closed tab from ticket 01
- [ ] Query parsing/filtering logic lives in pure functions, not
      interleaved with DOM manipulation
