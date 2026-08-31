---
State: area
---

# Spec: minimalistic UI for the .seed issue tracker

## Goal

A minimalistic, sleek, local-only browser UI for browsing `.seed/` issues —
inspired visually by GitHub's issue list — without turning the tracker into a
second source of truth.

## Scope

- **Read-only.** No editing, no status changes, no comment/issue creation from
  the UI. All writes still happen by hand-editing markdown or via the
  existing `.seed/scripts/seed-*.mjs` tools.
- **Local-only.** No deployment, no auth, no hosting concerns.

## Runtime shape

- New top-level directory: `.seed/ui/`
  - `generator.mjs` — reads `.seed/issues/**`, reuses `parseFrontmatter`,
    `VALID_STATUSES`, `isResolvedStatus` from `.seed/scripts/lib/seed-tracker.mjs`,
    writes `public/data.json`. Sort key: filesystem birthtime (newest first);
    issue numbers aren't globally comparable since they reset per feature.
  - `server.mjs` — plain Node `http` server (no framework), fixed port
    **3333**. Serves `public/` as static files, plus `/vendor/marked/` mapped
    directly to `node_modules/marked/lib/marked.esm.js` (no copy step). Fails
    with a clear error if port 3333 is already in use — does not silently
    pick another port.
  - `public/index.html`, `public/style.css`, `public/app.js` — hand-authored,
    not generated.
- New `package.json` script: `"seed:ui": "..."` — runs the generator, then
  starts the server, then auto-opens the default browser to
  `http://localhost:3333`.
- `marked` added as a devDependency, imported client-side in `app.js`,
  markdown rendered in-browser at expand-time (not baked into `data.json`).

## Data model (per issue, in data.json)

- `feature` (slug, from directory name)
- `number`, `slug`, `title`
- `status` (one of the 9 `VALID_STATUSES`)
- `blockedBy` (raw string, `"none"` or free text)
- `body` (raw markdown, description portion — everything before a
  `## Comments` heading if present)
- `comments` (raw markdown — everything after `## Comments`, or empty)
- `createdAt` (file birthtime, ISO string)

## Layout

Single flat list across all features (like GitHub's issue list), no sidebar,
no per-feature grouping/nesting.

- **Tabs:** Open / Closed only.
  - Closed = status in `{done, wontfix, resolved, superseded}`
    (`isResolvedStatus`)
  - Open = everything else
- **Search bar** with token syntax, all combinable with free text:
  - `status:<value>` — exact or partial match against the 9 statuses
  - `feature:<slug>` — exact match against feature directory slug
  - `blocked:yes` / `blocked:no` — whether `Blocked by` is anything other
    than `"none"`
  - remaining free text — substring match against title + body
- **Row contents:** status emoji indicator, title, feature label/tag
  (small, like a GitHub label — not a sidebar), relative "opened Xh/d ago"
  from `createdAt`. No checkboxes (dead UI in a read-only viewer).
- **Sort:** newest first by `createdAt`.
- **Click a row → inline expand in place** (no navigation, no separate
  page/panel). Expanded view always shows, with placeholders when empty:
  - Rendered markdown body
  - `Blocked by: <value>` line (always shown, including `"none"`)
  - Best-effort links: bare/prefixed issue numbers found in `Blocked by`
    text (e.g. `03`, `#03`, `ticket 03`, `03, 05`) are extracted and linked
    to `<same-feature>/issues/NN-*.md` if a matching file exists in that
    feature; anything that doesn't resolve falls back to plain text.
  - `Comments` section (always shown, with "(none yet)" placeholder when
    empty), rendered markdown.

## Status indicators

Emoji per status, defined in a single config object/map in `app.js` (or a
small shared module) so it's trivially editable later. Exact emoji choices
TBD at implementation time — just needs to be one lookup table, not scattered
literals.

## Visual style

- Dark theme only (no light-mode / `prefers-color-scheme` support).
- Minimal, sleek — GitHub issue list as the visual reference (see grill
  session for the reference screenshot), but adapted: two tabs instead of
  GitHub's open/closed-with-full-repo-chrome, no checkboxes, no assignee/
  milestone chrome that doesn't apply here.

## Frontend implementation

- Vanilla JS, no framework, no build step.
- Structured as: one `state` object (search query, active tab, expanded
  issue id) + one pure `render(state)` function that rebuilds the issue list
  from `state` + `data.json`. Filtering/search-token parsing implemented as
  pure functions separate from DOM code, specifically to avoid the
  "vanilla JS turns to spaghetti" failure mode (ad hoc DOM mutation
  scattered across handlers).

## Explicitly out of scope

- Editing/writing back to markdown files from the UI
- Kanban board / per-status tabs (9 tabs was considered, rejected as too
  busy — status is a search filter instead)
- Light theme
- Bundler/framework (Preact considered, rejected — scope doesn't warrant it)
- Sidebar feature filter (considered, rejected in favor of label + search
  token, to keep it a true flat list)
