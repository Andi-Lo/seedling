# seed-ui is built on Preact, served from node_modules, with no bundler

The seed-ui spec (`.seed/issues/seed-ui/spec.md`) fixed the frontend as "vanilla JS, no
framework, no build step" and listed "Bundler/framework (Preact considered, rejected — scope
doesn't warrant it)" as out of scope. That call was made for one flat issue list with two tabs
and inline expand, which the first five tickets delivered as a single `state` object plus one
pure `render(state)` in `.seed/ui/public/app.js`, with filtering kept in `logic.js` as pure,
unit-tested functions.

The open tickets change the shape of the app. A feature-level view with rendered specs (06), a
frontier view over Blocked-by edges (07), commit links (08), a memory-log tab (09), and a board
grouped by status (10) are four or five distinct views sharing one state and one data load. A
hand-rolled render function stays honest for one view; across five it becomes the ad hoc DOM
mutation the spec was written to avoid. This ADR reverses the spec's out-of-scope line. Per
`.seed/agents/docs/tracker-internals.md`, the spec itself stays untouched — a later decision that
diverges from a founding spec is recorded here and cited from the tickets it governs.

Decided 2026-09-06, in conversation rather than a grill session.

## Considered Options

- **Stay vanilla, grow `render(state)` by hand** — rejected. Routing between views, per-view
  local state (a collapsed board column, a selected frontier node), and re-rendering only what
  changed are exactly the problems a component model solves. Reimplementing them locally is
  more code than the framework it would avoid.
- **Preact + `htm` + `@preact/signals`, no bundler** — chosen. Three small packages
  (`@preact/signals` brings one internal dependency, `@preact/signals-core`), roughly 8 kB in
  total, each shipping a browser-ready ESM file that `server.mjs`'s `VENDOR_FILES` map
  can serve from `node_modules` the way it already serves `marked`. An import map in
  `index.html` gives the source bare specifiers (`preact`, `preact/hooks`, `htm/preact`,
  `@preact/signals`). `htm` gives JSX-shaped templates in plain tagged template literals, so
  Prettier and ESLint keep running on `.js` files unchanged.
- **Lit** — rejected. Also build-free, but its package graph (`lit`, `lit-html`,
  `lit-element`, `@lit/reactive-element`) means many deep imports to map, and class-based web
  components are more ceremony than these views need.
- **Svelte 5 or Vue single-file components** — rejected. Both want a compiler. A build step
  means `seedling apply` ships either built output (a second artifact to keep in sync with
  source) or a build the consumer must run before `npm run seed:ui` works. Vue's no-build mode
  exists but is the path its tooling treats as secondary.
- **React** — rejected. Nothing here that Preact lacks, at roughly ten times the size, and it
  wants JSX tooling to be pleasant.

## The constraints that decided it

- **`.seed/ui` ships whole into every consumer repo.** `scripts/lib/dist-manifest.mjs` lists
  the directory as a copied tree, and `dist-apply.mjs` merges `devDependencies` into the
  consumer's `package.json`. Any UI dependency is therefore a dependency every seedling user
  installs. Size and dependency count are a shipping concern, not a taste.
- **No build step is load-bearing, not a preference.** The runtime is a plain Node `http`
  server that maps vendor paths to files under `node_modules`. The Prettier and ESLint hooks in
  `.claude/settings.json` act on source files as written. A bundler would add a step both the
  server and the gates would have to learn about, and [ADR 0002](0002-portable-dependency-free-hook-scripts.md)'s
  portability argument applies to it unchanged.
- **The pure/DOM split survives.** `logic.js` and `logic.test.mjs` are untouched by the
  migration; only the DOM half of `app.js` becomes components. Components are testable in the
  existing `node --test` runner through `preact-render-to-string`, so the new views get unit
  tests without a browser harness.

## Consequences

- `preact`, `htm`, and `@preact/signals` become devDependencies, and so reach every consumer on
  the next `seedling apply`. `preact-render-to-string` joins them for tests.
- `server.mjs`'s `VENDOR_FILES` gains one entry per package, and `index.html` gains an import
  map. `/vendor/` stays the only way browser code reaches `node_modules`.
- The migration is its own ticket under `seed-ui`, and tickets 06, 07, 09, and 10 are blocked
  by it. Ticket 08 (commit links) and 11 (`createdAt` from git history) are generator-side and
  need not wait.
- Filtering, token parsing, and sort logic stay in `logic.js` as pure functions. Components
  render; they do not compute. A component that grows a filter is the smell this ADR exists to
  catch.
- The spec's "Vanilla JS, no framework, no build step" line is now historical. A reader
  reconciling the two should treat this ADR as the decision and the spec as the record of
  where the project started.
