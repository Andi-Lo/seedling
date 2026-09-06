---
Title: Migrate seed-ui to Preact (htm + signals, no bundler)
Status: ready-for-human
Blocked by: none
---

## What to build

The seed-ui viewer behaves exactly as it does today — tabs with counts, token search, feature
chip toggling, sort modes, inline expand with rendered markdown and highlighted code, copy
buttons, blocked-by links, persisted view, live reload — but its DOM layer is a small set of
Preact components driven by signals instead of one hand-rolled `render()` that rebuilds the
list. No bundler, no build step: Preact is served from `node_modules` through the server's
existing vendor map, and an import map in `index.html` resolves the bare specifiers.

This is the foundation the remaining `seed-ui` tickets (06 feature view, 07 frontier, 09
memory log, 10 board) build on. Decision record:
`docs/adr/0008-seed-ui-is-built-on-preact-without-a-bundler.md`. Read it first; it fixes what
stays where (`logic.js` stays pure, components render and never compute).

This ticket is written for a human working it by hand, so it carries file paths and a step
order that other tickets leave out. Paths are as of 2026-09-06.

## Step-by-step plan

### 0. Claim and branch

- Branch off `master`. `npm run seed:start -- <this ticket>` sets `Status: claimed`; from the
  main worktree it needs `SEED_ALLOW_MAIN_WORKTREE=1` in front of it.
- Run `npm run seed:ui` once before touching anything and click through every feature listed
  under "What to build". That is your before-picture for step 9.

### 1. Install the packages

```bash
npm i -D preact htm @preact/signals preact-render-to-string
```

- `@preact/signals` pulls in `@preact/signals-core`; that is expected.
- Confirm the browser-ready ESM files exist, since the vendor map points at them by path:
  `node_modules/preact/dist/preact.module.js`, `node_modules/preact/hooks/dist/hooks.module.js`,
  `node_modules/htm/dist/htm.module.js`, `node_modules/htm/preact/index.module.js`,
  `node_modules/@preact/signals/dist/signals.module.js`,
  `node_modules/@preact/signals-core/dist/signals-core.module.js`. If a filename differs in the
  installed version, read that package's `exports` field and use what it names as `module` or
  `import`.

### 2. Serve them and map them

- In `.seed/ui/server.mjs`, add one `VENDOR_FILES` entry per file above under a
  `/vendor/<package>/...` path, alongside the existing `marked` and `prismjs` entries.
- In `.seed/ui/public/index.html`, add an import map **before** the `app.js` module script:

  ```html
  <script type="importmap">
    {
      "imports": {
        "preact": "/vendor/preact/preact.module.js",
        "preact/hooks": "/vendor/preact/hooks.module.js",
        "htm": "/vendor/htm/htm.module.js",
        "htm/preact": "/vendor/htm/preact.module.js",
        "@preact/signals": "/vendor/@preact/signals.module.js",
        "@preact/signals-core": "/vendor/@preact/signals-core.module.js",
        "marked": "/vendor/marked/marked.esm.js"
      }
    }
  </script>
  ```

  Every bare specifier the vendor files import internally must be in the map, not just the
  ones your code imports. `htm/preact` imports `preact` and `htm`; `@preact/signals` imports
  `preact`, `preact/hooks`, and `@preact/signals-core`. A missing one fails in the browser
  with "Failed to resolve module specifier".

- Change the marked import in `app.js` from the `/vendor/...` path to the bare `marked`. This
  is what makes step 7 possible: bare specifiers resolve in Node through `node_modules` and in
  the browser through the import map, so the same component file runs in both.
- Smoke test: restart `npm run seed:ui`, open the devtools console, run
  `await import('htm/preact')`. It should return a module with `html` and `render`.

### 3. Prove the mount before migrating anything

- Give `<main>` an id (or add `<div id="app">` inside it) and, in `app.js`, render a
  one-line `html` template containing a paragraph into it with Preact's `render`. Check it
  appears. Delete it. You now know the whole no-bundler pipeline works and every later
  failure is your code.

### 4. State becomes signals

- New file `.seed/ui/public/state.js`. Export one signal per field of today's `state`
  object: `tab`, `sort`, `query`, `issues`, `expanded` (keep `expanded` as a `Set`, and
  assign a **new** Set on every change so the signal notices).
- Export a `computed` for the filtered rows and one for tab counts. Both call the existing
  `filteredIssues` and `tabCounts` from `logic.js` unchanged; build the plain
  `{ tab, sort, query, issues, expanded }` snapshot they expect from the signals' `.value`s
  inside the computed. Do not move filtering logic into components or into `state.js`.
- Replace every `persistView()` call site with one `effect()` in `state.js` that calls
  `savePersistedView` whenever `tab`, `sort`, or `query` changes. Initial values come from
  `loadPersistedView()`, exactly as `init()` does today.
- Guard: nothing at module top level may touch `document`, `window`, or `localStorage`.
  Node has none of them, and step 7 imports these modules in Node.

### 5. Components, one per existing render function

Create them under `.seed/ui/public/components/`, one file each, using `html` from
`htm/preact`. The mapping from today's `app.js`:

| Today                                    | Component     | Notes                                                                                                                                                                             |
| ---------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| search bar markup + input/clear handlers | `SearchBar`   | Controlled input bound to the `query` signal. Clear button hidden when empty (`hidden` attribute, as today). Clear refocuses the input via a `ref`.                               |
| `.tabs` + `#sort-select` + count sync    | `TabsBar`     | Reads the counts computed; writes `tab` and `sort` signals. `aria-selected` from `tab.value`.                                                                                     |
| `render()` list + empty state            | `IssueList`   | Maps the filtered computed to rows; renders "No issues here." when empty. Give each row a `key` from `issueKey(issue)`.                                                           |
| `renderRow`                              | `IssueRow`    | Header click toggles the key in `expanded`. Feature chip click stops propagation and calls `toggleFeatureToken` on `query`. Renders `IssueDetail` when expanded.                  |
| `renderDetail`                           | `IssueDetail` | Frontmatter and blocked-by become real elements (see below). Markdown body via `dangerouslySetInnerHTML`; a `useEffect` with a `ref` calls `Prism.highlightAllUnder` after mount. |
| `createCopyButton` / `createCopyActions` | `CopyButton`  | The "copied" flash becomes a local `useState` plus a timeout in `useEffect`; no class juggling.                                                                                   |
| module-level glue in `init()`            | `App`         | Composes the above. `app.js` shrinks to: load persisted view, fetch issues, render `App` into the root, start the EventSource.                                                    |

- `escapeHtml` goes away. Preact escapes text nodes. The two places that built HTML strings —
  `renderFrontmatterHtml` and `renderBlockedByHtml` — map their `parseFrontmatterLines` /
  `blockedBySegments` results to spans and anchors directly in the template instead.
- `STATUS_EMOJI`, `relativeTime`, and `issueKey` stay as they are (move them to a small
  `format.js` if `app.js` feels crowded). Keep `relativeTime` exported.
- Prism stays a global loaded by classic `<script>` tags. In the highlight effect, guard with
  `typeof Prism !== 'undefined'` so the component also renders where Prism is absent.
- `index.html` loses the static search/tabs/list markup; the header can stay static.

Order that keeps you unblocked: `CopyButton` first (leaf, self-contained), then
`IssueDetail`, `IssueRow`, `IssueList`, then `SearchBar` and `TabsBar`, then `App` and the
switch-over in `app.js`. Until the switch-over, the old `render()` keeps working, so you can
stop mid-way with a running app.

### 6. Live reload

- The `EventSource` handler becomes: fetch `data.json`, assign `issues.value`. Nothing calls
  render; the computed and components update on their own.

### 7. Component tests in the existing runner

- New file `.seed/ui/components.test.mjs`, picked up by the existing `.seed/ui/*.test.mjs`
  glob in `npm run test:scripts`. Use `render` from `preact-render-to-string` and plain
  `node:assert` string checks, matching the style of `logic.test.mjs`.
- Cover at least: `IssueRow` renders the status emoji, title, feature chip, and `#NN`;
  `IssueList` renders the empty state for no rows; an expanded `IssueRow` renders the
  `Blocked by:` line and a link for a resolvable blocker; `TabsBar` marks the active tab
  `aria-selected="true"` and shows counts.
- If a test fails on `document is not defined`, a module is touching the DOM at import time
  or during render instead of inside an effect or handler. Fix the module, not the test.

### 8. Manifest and gates

- `scripts/lib/dist-manifest.mjs`: add every new file under `.seed/ui/public/` (`state.js`,
  the `components/` files, `format.js` if you made one) to the copy list next to `app.js`,
  and `components.test.mjs` to the exclude list next to `logic.test.mjs`. The
  manifest-coverage test fails on any unlisted file, and it runs last in the `Stop` gate.
- The consumer `package.json` merge carries the whole `devDependencies` object, so the new
  packages reach consumers on their next `seedling apply` without a manifest change. Confirm
  by checking how `marked` and `prismjs` got there.
- `npm run format`, `npm run lint`, `npm run test:scripts`. `htm` templates are ordinary
  tagged template literals, so ESLint needs no JSX configuration.

### 9. Manual verification, against the before-picture from step 0

- Open / Closed / All tabs switch and show the same counts as before.
- `status:`, `feature:`, `blocked:` tokens and free text filter; clicking a feature chip
  adds and removes its token; the clear button empties and refocuses.
- All three sort modes.
- Expand and collapse rows; frontmatter block, `Blocked by:` line with working links,
  rendered markdown, syntax highlighting on fenced code.
- Copy path and copy file buttons flash the check icon and put the right value on the
  clipboard.
- Reload the page: tab, sort, and query come back.
- Edit any ticket file while the server runs: the list updates without a reload.
- `data.json` is byte-identical before and after; the generator is untouched.

### 10. Close

- `npm run seed:close -- <this ticket>`. Tickets 06, 07, 09, and 10 can now be re-triaged
  with `Blocked by: 12`, per ADR 0008.

## Acceptance criteria

- [ ] `preact`, `htm`, `@preact/signals`, and `preact-render-to-string` are devDependencies; no bundler, transpiler, or build script was added
- [ ] `server.mjs` serves each Preact-side ESM file through `VENDOR_FILES`; `/vendor/` remains the only route from browser code to `node_modules`
- [ ] `index.html` carries an import map covering every bare specifier the vendor files import, and `marked` is imported by bare name
- [ ] The DOM layer is Preact components under `.seed/ui/public/components/`; `app.js` holds only bootstrap
- [ ] Application state lives in signals; filtering, token parsing, sorting, and tab counts still come from `logic.js`, which is unchanged
- [ ] `logic.test.mjs` passes unchanged
- [ ] `components.test.mjs` renders components with `preact-render-to-string` under `node --test` and covers the cases in step 7
- [ ] Every item in step 9 checks out against the pre-migration behaviour
- [ ] New files are registered in `dist-manifest.mjs`; `npm run format`, `npm run lint`, and `npm run test:scripts` pass
- [ ] `.seed/issues/seed-ui/spec.md` is untouched; ADR 0008 is the record of the reversal
