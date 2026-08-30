---
Title: seed-ui tab counts, sort modes, and live reload
Status: done
Blocked by: none
---

## Problem Statement

The `.seed/ui` local issue tracker viewer only offers an Open/Closed split, always
shows issues newest-first with no way to reorder them, and requires manually
re-running `npm run seed:ui` (regenerate + restart) any time an issue file
under `.seed/issues/` changes — there's no way to get a full at-a-glance
overview of every issue, review a feature's issues in planning order, or see
edits reflected in the browser without a manual restart.

## Solution

Add a third `All` tab alongside `Open`/`Closed` (order: Open, Closed, All;
`Open` stays the default view) so the tracker can show a complete overview.
Each tab carries a live count badge that reflects the currently active search
query. Add a sort dropdown with three modes — `Newest first` (default),
`Oldest first`, and `Issue number` (grouped by Feature, ascending within each
group, since issue numbers reset per Feature) — and persist the chosen tab,
sort mode, and search query in `localStorage` so the view survives a reload.
Make the `seed-ui` server watch `.seed/issues/**` and push a live-reload
notification to the browser over Server-Sent Events whenever a file changes,
so the displayed data updates automatically without a manual restart or
refresh, while preserving the current tab/sort/query/expanded-row state.

## User Stories

1. As a maintainer triaging issues, I want an "All" tab, so that I can see every issue regardless of status without switching between Open and Closed.
2. As a maintainer, I want the tabs ordered Open, Closed, All, so that my existing muscle memory for Open/Closed is undisturbed.
3. As a maintainer, I want the default tab on page load to stay Open, so that the most actionable issues are what I see first.
4. As a maintainer, I want each tab to show a live count badge, so that I can gauge issue volume per bucket at a glance.
5. As a maintainer, I want the count badges to reflect my current search query, so that I can see how many issues match a filter within each bucket without opening every tab.
6. As a maintainer, I want to sort issues by newest first, so that I see the most recently opened work first (this is also the default).
7. As a maintainer, I want to sort issues by oldest first, so that I can find long-standing issues that may need attention.
8. As a maintainer, I want to sort issues by issue number, so that I can review a feature's issues in the order they were created/planned.
9. As a maintainer, when sorting by issue number, I want issues grouped by Feature first (alphabetically) and ordered ascending within each Feature, so that the ordering is meaningful even though issue numbers reset per Feature.
10. As a maintainer, I want the sort control to be a dropdown offering exactly the three modes at once, so that I can pick a mode directly without cycling through irrelevant ones.
11. As a maintainer, I want my chosen tab, sort mode, and search query to persist across page reloads, so that I don't have to re-set my view every time I refresh or restart the server.
12. As a maintainer, I want the persisted view to load automatically when I open the page, so that reopening the tracker resumes where I left off.
13. As a maintainer, I want the seed-ui server to detect changes under `.seed/issues` automatically, so that I don't have to restart the server or manually regenerate `data.json` after editing an issue file.
14. As a maintainer, I want the browser to update automatically when the underlying data changes, so that I don't have to manually refresh the page to see new/edited/removed issues.
15. As a maintainer, I want my current tab, sort mode, search query, and expanded rows preserved across a live-reload update, so that an in-progress review isn't disrupted by an unrelated background edit.
16. As a maintainer, I want live reload to work whether I edit issue files by hand, via `seed-new-issue.mjs`, or via Claude Code's Write/Edit tools, so that no editing path is a blind spot.
17. As a maintainer, I want a brand new feature directory created under `.seed/issues` to be picked up by live reload too, so that I don't have to restart the server after starting a new feature.
18. As a maintainer running seed-ui on macOS, Windows, or Linux, I want live reload to behave consistently, so the tool works the same regardless of my OS.
19. As the maintainer of seedling itself (distributed into other repos via a git-URL dependency), I want live reload implemented without adding a new runtime dependency, so every consumer repo that pulls in seedling's tooling tier doesn't inherit extra dependency weight.
20. As a future contributor reading `server.mjs`, I want the minimum supported Node version documented and enforced, so I understand why relying on recursive `fs.watch` is safe.
21. As a maintainer, I want `npm run seed:ui` to remain the single command that generates data and starts the server, so the day-to-day workflow doesn't get more complicated even though the internals changed.
22. As a maintainer, I want `node .seed/ui/generator.mjs` to keep working standalone (without starting the server), so I can regenerate `data.json` manually if I ever need to.
23. As a maintainer, I want the All tab, sort dropdown, and count badges to match the existing dark, minimal, GitHub-inspired visual style, so the UI doesn't feel bolted-on.
24. As a maintainer, I want clicking a feature tag to keep filtering search as it does today, composing correctly with the new tabs/sort/live-reload, so existing interactions keep working after this change.

## Implementation Decisions

- **`.seed/ui/public/logic.js`** (pure functions, no DOM):
  - `visibleIssues` gains an `'all'` tab value that returns every issue unfiltered by `closed`, alongside the existing `'open'`/`'closed'` behavior.
  - New `sortIssues(issues, mode)`: `mode` is `'newest'` (default) or `'oldest'`, comparing by `createdAt`; or `'number'`, which groups by `feature` (locale string compare, ascending) and then sorts ascending by the numeric value of `number` within each group.
  - Query-matching is factored out of `filteredIssues` into a reusable step so both the row list and the tab counts can filter by the current search query independently of which tab is active — the tab counts need "how many match this query, per tab" without being scoped to only the currently-selected tab.
  - New `tabCounts(state)` (or equivalent): given the query-filtered issue set, returns counts for `open`, `closed`, and `all`, so all three badges update together as the query changes.
  - `filteredIssues(state)` composes: query filter → tab filter → sort by `state.sort`.
- **`.seed/ui/public/localStorage.js`** (new file): thin persistence helpers for the UI's tab/sort/query state — a getter that reads and validates persisted values (falling back to defaults if missing/corrupt) and a setter that writes them. Not a general-purpose store; scoped to exactly the three persisted fields.
- **`.seed/ui/public/app.js`**:
  - `state` gains a `sort` field (default `'newest'`); tab/sort/query are seeded from `localStorage.js` on init and written back on every change to any of the three.
  - Renders a count badge inside each tab button, recomputed on every `render()` via `tabCounts`.
  - Renders a `<select>` sort control (three `<option>`s) next to the tabs; changing it updates `state.sort`, persists it, and re-renders.
  - Opens an `EventSource` against a new `/events` endpoint; on message, refetches `data.json`, replaces `state.issues`, and calls `render()` — `state.tab`/`state.sort`/`state.query`/`state.expanded` are untouched by this, so the visible view doesn't jump around when a background edit lands.
- **`.seed/ui/generator.mjs`**: the existing bottom-of-file script (call `collectIssues()`, write `data.json`, log) becomes an exported `generateData()` function; a direct-execution guard (`if this module is the entry point`) keeps `node .seed/ui/generator.mjs` working standalone exactly as before.
- **`.seed/ui/server.mjs`**:
  - Calls `generateData()` once at startup (replacing the old two-step `generator.mjs && server.mjs` shell chain).
  - Sets up `fs.watch('.seed/issues', { recursive: true }, ...)`, debounced (a single pending timer collapses a burst of fs events from one save into one regenerate-and-notify cycle).
  - On a (debounced) change: re-run `generateData()`, then push a change notification to every currently-connected SSE client.
  - New `GET /events` route: sets SSE response headers, keeps the response open, adds it to an in-memory set of connected clients, and removes it on client disconnect.
- **`package.json`**: `seed:ui` script simplifies to just start the server (`generateData()` now happens inside `server.mjs` itself); adds an `engines.node` field requiring `>=22`.
- **`.nvmrc`**: populated with `22` (currently empty).
- **`README.md`**: Prerequisites section's Node version requirement raised from `18+` to `22+`, with the reasoning (recursive `fs.watch` reliability on Linux) noted briefly.
- **`.seed/ui/public/index.html`**: adds the `All` tab button and the sort `<select>`; tab buttons gain a badge element for the count.
- **`.seed/ui/public/style.css`**: styles the count badge (small pill, consistent with the existing `.issue-feature` tag treatment) and the sort `<select>` (matching the existing dark input/tab styling).

## Testing Decisions

- Good tests here exercise `logic.js`'s pure functions directly (plain objects in, plain values/arrays out) — no DOM, no filesystem, no network — exactly the existing style in `.seed/ui/logic.test.mjs` (see its `issue()` factory helper and `node:test`/`assert` usage).
- `visibleIssues`'s new `'all'` case, `sortIssues` (all three modes, including the Feature-then-number grouping), the query/tab-count split, and `tabCounts` are all covered in `.seed/ui/logic.test.mjs`, following the file's existing conventions.
- No new automated test coverage for the live-reload plumbing (`fs.watch`, debouncing, the SSE endpoint) or for `generateData()`/`generator.mjs`'s filesystem orchestration. This matches this repo's existing line: `.seed/scripts/seed-index.mjs` and the current `.seed/ui/generator.mjs` are both filesystem-I/O orchestration scripts with no test file today — only the pure logic they call into (`scripts/lib/seed-tracker.mjs`) is unit-tested. `localStorage.js` similarly stays untested, matching `app.js` (the DOM-touching layer), which also has no test file.
- Live reload and the persisted view are verified manually: run `npm run seed:ui`, exercise the tabs/counts/sort/search, reload the page and confirm the view is restored, then edit an issue file on disk and confirm the browser updates without a manual refresh.

## Out of Scope

- Author/assignee tracking (a UI mockup shown during design showed an author name; there's no `Author` frontmatter field today and adding one is a separate, larger change).
- Renaming this feature's old slug to `seed-ui` — a naming cleanup unrelated to these three requirements. (That rename has since happened; the slug is now `seed-ui`.)
- Any editing/write-back capability in the UI — it stays read-only, per the original founding spec for this feature.
- A descending issue-number sort mode — only ascending was requested.
- WebSockets or any bidirectional live channel — SSE is one-way and sufficient for a change notification.
- A general "browse grouped by feature" mode outside of what the issue-number sort's grouping already provides.
- Preserving compatibility with Node versions below 22 — the minimum is being raised, not kept flexible.
- Rewriting the historical `.seed/issues/seed-ui/spec.md` founding document — it stays as the historical record of the original build; this ticket is the addendum for this round of changes.

## Further Notes

- This ticket was filed under the Feature's old slug, which predated the tracker's rename to `.seed`; renaming it was out of scope here (see Out of Scope) and has since been done — the Feature now lives at `.seed/issues/seed-ui/`.
- `CONTEXT.md` was updated during design to flag that an Issue's `NN` number is scoped to its Feature, not globally unique — directly relevant to why the issue-number sort groups by Feature first.
- No ADR was recorded for the SSE-over-WebSocket / no-new-dependency / Node-22 decision, at the requester's choice, despite meeting this project's ADR bar (hard to reverse, surprising without context, a real trade-off). Worth keeping in mind if a future reader wonders why.
