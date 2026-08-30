---
Title: Generate, serve, and launch the base issue list
Status: done
Blocked by: none
---

## What to build

Running `npm run seed:ui` reads every issue under `.seed/issues/**`, reuses
`parseFrontmatter` / `VALID_STATUSES` / `isResolvedStatus` from
`.seed/scripts/lib/seed-tracker.mjs` (no bespoke frontmatter re-parsing),
writes `.seed/ui/public/data.json`, starts a plain Node `http`
static server on fixed port **3333** (serving `.seed/ui/public/` plus
`/vendor/marked/` mapped to `node_modules/marked/lib/marked.esm.js`), and
auto-opens the default browser to `http://localhost:3333`. If port 3333 is
already in use, fail with a clear error instead of silently picking another
port.

The page renders a dark-themed, GitHub-issue-list-inspired flat list across
all features (no per-feature grouping, no sidebar): each row shows a status
emoji indicator (looked up from a single config/map, not scattered
literals), the title, a small feature-slug label/tag, and a relative
"opened Xh/d ago" string computed from the issue file's filesystem
birthtime. Two tabs: **Open** (status not in
`done`/`wontfix`/`resolved`/`superseded`) and **Closed** (status in that
set) — use `isResolvedStatus`. List is sorted newest-first by that same
birthtime. No search bar and no row-expand yet — those are separate tickets.
No checkboxes (this UI is read-only).

Full spec: `.seed/issues/seed-ui/spec.md`.

## Acceptance criteria

- [x] `npm run seed:ui` script exists in `package.json`
- [x] `.seed/ui/generator.mjs` writes `public/data.json` from
      `.seed/issues/**`, importing frontmatter parsing/status helpers from
      `.seed/scripts/lib/seed-tracker.mjs`
- [x] `.seed/ui/server.mjs` serves `public/` statically on port
      3333, serves `/vendor/marked/` from `node_modules/marked`, and exits
      with a clear error message (not a silent port fallback) if 3333 is
      taken
- [x] Running the script opens the browser automatically to
      `http://localhost:3333`
- [x] Page shows a dark-themed flat list of all issues across all
      features, each row with status emoji, title, feature label, and
      relative "opened X ago" text
- [x] Open/Closed tabs filter correctly using `isResolvedStatus`
- [x] List is sorted newest-first by file birthtime
- [x] No checkboxes, no search bar, no row-expand behavior in this ticket
