---
Title: scripts/*.mjs invoked via npm run stop being copied into the consumer's tree
Status: wontfix
Blocked by: none
---

## What to build

The `drafty` incident that motivated this ticket: `scripts/lib/release.mjs` ships `copy`-tier
(harness-class) solely because `scripts/sync-default-branch.mjs` — also shipped — imports
`isWorkingTreeClean` from it (`scripts/lib/dist-manifest.mjs` line ~124), while `scripts/release.mjs`
itself is `exclude`-tier, "maintainer-only, a consumer never runs this against their own repo"
(same file, ~line 247). A consumer (`drafty`) wrote their own `scripts/release.mjs` CLI and, finding
`scripts/lib/release.mjs` already sitting in their tree with generically-useful helpers
(`bumpVersion`/`isWorkingTreeClean`), added an `applyRelease` export straight into it instead of a
file of their own. The next `apply` overwrote it — this is the already-shipped, already-tested
`overwrote` outcome for a harness-class file with a marker entry
(`.seed/issues/apply-ownership/issues/02-...md`: "Apply writes the incoming version anyway, because
a local edit to a harness file was always drift by seedling's own rule"), not a detection gap — and
`drafty`'s own `scripts/release.mjs` broke at
`SyntaxError: ... does not provide an export named 'applyRelease'`.

This is the same shape as this spec's own motivating example (`velato`'s `scripts/setup.mjs`
colliding with seedling's), and the spec's Approach already names the fix: stop copying
`scripts/*.mjs` files that are invoked only via a plain `npm run <script>` indirection, and point
the consumer's `package.json` script at `node node_modules/seedling/<path>` instead — generalizing
the `{ from: 'test:scripts:consumer', as: 'test:scripts' }` rename `MANIFEST.consumerScripts`
already ships (`apply-ownership` ticket 09). `npm run` guarantees the consumer's own package root as
`cwd`, so the relative `node_modules/seedling/...` path always resolves correctly there — no
worktree/`$CLAUDE_PROJECT_DIR` problem exists for this half, unlike `.claude/hooks/`.

This ticket does that relocation for every `scripts/*.mjs` file reachable only through a
`npm run`-invoked entry in `MANIFEST.consumerScripts` today: `setup`, `reap`,
`sync-default-branch`, and `scripts/lib/release.mjs` (kept alive only by `sync-default-branch.mjs`'s
import). Doing all four together, not just `release.mjs`, closes both this incident and the spec's
own motivating `setup.mjs` collision in one pass, using the exact same mechanism — splitting them
across two tickets would re-run the same manifest surgery twice for one uniform change.

**Deliberately excluded from this ticket**, found while reading the code:

- `.seed/scripts/*.mjs`/`seed:*` commands — also `npm run`-invoked and covered by the same
  mechanism in principle, but `seed:ui` needs an actual code change first (`.seed/ui/generator.mjs`/
  `server.mjs`'s `repoRoot` derivation, already called out in this spec's own Implementation
  Decisions) — that's a distinct, well-scoped follow-on slice, not a manifest-only change like this
  ticket's four.
- `scripts/check-skills-contract.mjs` (and therefore `scripts/lib/skills-contract.mjs`, and the
  `scripts/lib/dist-build.mjs`/`dist-manifest.mjs` it in turn imports — the two files this ticket
  idea separately flagged as "shouldn't ship at all"). This one is **not** a simple reclassification:
  it's invoked from `.claude/hooks/lib/quality-gate-steps.mjs`'s `GATE_STEPS` as a literal
  `node scripts/check-skills-contract.mjs` command string, not through `npm run` — so it has exactly
  the same worktree-with-no-own-`node_modules` bootstrap problem this spec's Alternatives-considered
  section rejects a naive fix for under `.claude/hooks/`, not the simpler problem this ticket
  solves. It belongs with the `.claude/hooks/` resolver-shim ticket, not this one.

### Alternatives considered

- **Minimal slice: relocate only `release.mjs` + `sync-default-branch.mjs`.** Fixes exactly this
  incident's evidence trail with the smallest diff. Rejected as the sole scope: it leaves the
  spec's own motivating `velato` `setup.mjs` collision unresolved by this ticket, requiring the same
  manifest/package.json surgery again almost immediately for `setup`/`reap`.
- **Broader slice: fold in `.seed/scripts/*.mjs` and/or the `dist-build.mjs`/`dist-manifest.mjs`
  reclassification.** Rejected here: `seed:ui` needs a real code fix first, and
  `check-skills-contract.mjs`'s chain is invoked outside `npm run` entirely, hitting the harder,
  not-yet-designed resolver-shim problem — bundling either in would smuggle a design decision this
  ticket has no basis to make.

## Acceptance criteria

- [ ] `scripts/setup.mjs`, `scripts/lib/setup.mjs`, `scripts/reap.mjs`, `scripts/lib/reap.mjs`,
      `scripts/sync-default-branch.mjs`, `scripts/lib/sync-default-branch.mjs`, and
      `scripts/lib/release.mjs` move from `MANIFEST.copy` to `MANIFEST.exclude`, with a comment
      following the existing `*.test.mjs`/`test:scripts` precedent explaining they ship only via
      the installed package now; `manifest-coverage.test.mjs` still passes.
- [ ] `MANIFEST.consumerScripts` renames `setup`, `reap`, and `sync-default-branch` the same way
      `{ from: 'test:scripts:consumer', as: 'test:scripts' }` already renames the test runner, so
      each consumer-facing `npm run <name>` invokes `node node_modules/seedling/scripts/<name>.mjs`.
- [ ] `scripts/setup.mjs`, `scripts/reap.mjs`, and `scripts/sync-default-branch.mjs` stop deriving
      `repoRoot` from their own file location (`path.dirname(fileURLToPath(import.meta.url))`,
      currently in all three) and instead resolve it against `process.cwd()` the way
      `.seed/scripts/lib/seed-git.mjs`'s `repoRoot(cwd)` (`git rev-parse --show-toplevel`) already
      does — otherwise, running from `node_modules/seedling/scripts/`, `repoRoot` silently resolves
      to the installed package instead of the consumer's repo, the same bug class this spec already
      diagnosed and fixed for `.seed/ui/generator.mjs`/`server.mjs`, just not yet named for these
      three files.
- [ ] A fresh `applyFromSource`/`npx seedling apply` against a scratch consumer tree no longer
      writes any of the seven relocated paths.
- [ ] A scratch reproduction of the `drafty` incident (a consumer's own `scripts/release.mjs`
      importing a hand-added `applyRelease` from what used to be a shipped `scripts/lib/release.mjs`)
      shows there is no seedling-owned `scripts/lib/release.mjs` left in the consumer's tree to add
      an export to — a consumer wanting that helper now has to write their own file importing
      `node_modules/seedling/scripts/lib/release.mjs`, so a future seedling release can no longer
      silently delete code that never lived at a seedling-owned path.
- [ ] A dry run (or scratch clone) against a consumer with its own `scripts/setup.mjs` (the
      `velato` shape from `apply-ownership`'s spec) shows the `collision` outcome is gone for that
      path — satisfying this spec's User Story 1 and User Story 11.
- [ ] `npm run setup`, `npm run reap`, and `npm run sync-default-branch` behave identically for a
      consumer after this change (User Story 12), verified by the existing
      `scripts/lib/setup.test.mjs`/`reap.test.mjs`/`sync-default-branch.test.mjs` suites still
      passing when run via `test:scripts` from `node_modules/seedling`.

## Open Questions

- **Whether `setup`/`reap`/`sync-default-branch` should keep the plain `harness` treatment
  (written unconditionally, any local edit is drift, per `CONTEXT.md`'s Ownership class entry and
  `apply-ownership` ticket 02) once they no longer live in the consumer's tree at all, or whether
  this ticket idea's own observation — "generic git helpers a consumer may legitimately want to
  fork/customize, unlike `.seed/scripts/` tracker internals" — means they need a different
  disposition that preserves forkability.** Today they're already `harness`-class with no fork
  path (an edit is drift, overwritten unconditionally), and this spec's User Story 3 names all
  three for the same relocation as everything else with no forkability carve-out, so recommended
  default is to relocate them exactly like `release.mjs`'s lib — no behavior change from today's
  actual policy, just a change in _where_ the unforkable file lives. Flagging because relocating
  off-copy forecloses ever forking them later without a new mechanism (there is no local file left
  to fork from), which is a bigger door to close than it looks.
- **Whether `scripts/check-skills-contract.mjs` / `scripts/lib/dist-build.mjs` /
  `scripts/lib/dist-manifest.mjs` should stop shipping via the `.claude/hooks/` resolver-shim
  ticket once that lands, or need their own smaller fix** (e.g. `GATE_STEPS`' command string
  becoming dynamically resolved, mirroring the dynamic import `run-quality-gate.mjs`'s own
  `quality-gate-steps.mjs` load is already getting per this spec's Implementation Decisions).
  Recommended default: fold it into the `.claude/hooks/` ticket, since it shares that ticket's
  exact resolution mechanism (a command invoked outside `npm run`, needing the same
  worktree-safe lookup), not this ticket's.
- **How a "ships via the installed package, not via `apply`" path should be recorded in the
  manifest** — a new tier, or reusing `exclude` with a rationale comment the way `*.test.mjs`
  already does. This spec's own Implementation Decisions section leaves this open explicitly.
  Recommended default: reuse `exclude`, matching the existing precedent — introducing a new tier
  for this one ticket's four files is more design surface than the change needs, and nothing else
  in the manifest currently distinguishes "excluded because maintainer-only" from "excluded because
  it ships from `node_modules` instead," so a shared tier with an explanatory comment costs
  nothing today.

## Comments

Closed `wontfix` (2026-10-27). [ADR 0010](../../../../docs/adr/0010-seedling-writes-only-paths-it-owns.md) rejects running harness code from `node_modules/seedling`; the `seed-bundle` feature (`.seed/issues/seed-bundle/spec.md`) moves the code into the Seed bundle instead.
