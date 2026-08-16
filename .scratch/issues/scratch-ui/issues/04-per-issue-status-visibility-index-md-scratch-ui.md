---
Title: Per-issue status visibility (INDEX.md + scratch-ui)
Status: ready-for-agent
Blocked by: none
---

## What to build

Two visibility improvements on top of the existing `scratch-ui` viewer:

1. `INDEX.md` shows, under each **open/in-progress** Feature, a nested list of that Feature's Issues (`NN — Title — status`, ascending by issue number, with a `(blocked)` marker when `Blocked by` isn't `none`). **Done** Features keep the existing single-line `N/M done` rollup, unchanged.
2. In the running `scratch-ui` app, clicking an issue row's feature tag toggles `feature:<slug>` into the search box — merging with any other tokens/free text already typed, and clearing just that token if the same tag is clicked again while active. No new sidebar; this only makes the existing `feature:` search token easier to use (see this feature's `spec.md` — a persistent sidebar was already considered and rejected).

## Acceptance criteria

- [ ] `node .scratch/scripts/scratch-index.mjs` regenerates `INDEX.md` with a nested, ascending-by-number issue list under every open/in-progress Feature; Done Features remain a single rollup line
- [ ] Nested issue lines show `NN — Title — status`, with `(blocked)` appended when the issue's `Blocked by` value isn't `none`
- [ ] `scratch-tracker.test.mjs` covers the new per-issue rendering (including the blocked marker and the done-features-stay-collapsed behavior)
- [ ] In `scratch-ui`, clicking a row's feature tag sets `feature:<slug>` in the search box without discarding other existing tokens/free text
- [ ] Clicking the same feature tag again while it's the active filter clears only the `feature:` token
- [ ] No persistent sidebar/feature-nav element is added
