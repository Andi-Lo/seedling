---
Title: broken-import guard precision: no false positives from prose, config tests, or stale messages
Status: ready-for-agent
Blocked by: none
---

## What to build

Ticket 25's guard (apply exits 1 when a written `.mjs` file imports from a
skipped file) works — it caught two real stale-file pairs in velato on its
first production run. But it cries wolf in two ways, one latent and one
live, found by the v2.3.0..v2.3.2 code review (Sonnet agent) and by that
same velato run.

**1. Live: a shipped test of consumer-owned config makes apply exit 1
forever.** Dist ships `.claude/hooks/lib/quality-gate-steps.test.mjs`,
which imports `./quality-gate-steps.mjs` — a file that is _by design_
consumer configuration (velato's copy defines its own gate steps:
`bikepacking-mcp typecheck`, `web tests`, …) and therefore correctly
skipped as locally edited on every apply. The guard fires on the pair on
every run, so a consumer doing everything right still gets exit 1. The
root fix is not in the guard: **stop shipping
`quality-gate-steps.test.mjs`** (exclude it in
`scripts/lib/dist-manifest.mjs`) — a test of consumer config belongs to
seedling's repo, not the consumer tree. Audit the manifest for any other
shipped test whose subject is consumer-customized config while at it.

**2. Latent: the import regex matches prose.** `FROM_RE` in
`scripts/lib/dist-apply.mjs` (`/\bfrom\s+['"](\.\.?\/[^'"]+)['"]/g`)
requires no `import`/`export` keyword, so a doc comment like
`// differs from './old-behavior.mjs' in one key way` — exactly this
codebase's comment idiom — produces a false broken-import and a hard exit
1 for every consumer. Nothing currently shipped triggers it; the first
future file that documents a rename this way will. Fix: require the
statement shape (e.g. anchor on `\b(?:import|export)\b[^;]*?\bfrom\b`) or
strip comments before scanning — either is fine, with tests proving a
relative path in a line comment, a block comment, and a string literal no
longer registers, while multi-line real imports still do.

Two riders from the same review, small enough to fold in rather than
ticket separately:

- `bin/seedling.mjs`'s guard message says `see "Updating" in the seedling
README`; the actual heading is `### Updating later`. Make the quote
  exact.
- `applyDist`'s final `writeVersionMarker` call rewrites the identical
  `files` map the last per-file `record()` already wrote (only the
  timestamp differs). Skip the final write when `record()` fired at least
  once; keep it for the nothing-to-write case so `ref`/`appliedAt` still
  refresh.

## Acceptance criteria

- [ ] `quality-gate-steps.test.mjs` no longer ships in dist (manifest
      excludes it with a comment saying why), and an apply against a
      consumer with a customized `quality-gate-steps.mjs` exits 0
- [ ] A relative path inside a line comment, block comment, or string
      literal in a shipped `.mjs` file never registers as an import; real
      static imports (single-line, multi-line, bare side-effect,
      re-export) still do — covered by tests on
      `relativeImportSpecifiers`
- [ ] The guard's error message quotes the README heading exactly as it
      appears
- [ ] The marker is written exactly once per applied file plus at most one
      trailing write when nothing was applied; existing durable-marker
      regression tests stay green
- [ ] The dist-apply suite and full `npm run test:scripts` pass
