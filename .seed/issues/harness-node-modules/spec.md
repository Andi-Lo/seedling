---
State: effort
---

## Problem Statement

This spec supersedes and absorbs the draft ticket at
`.seed/issues/drafts/issues/02-run-the-harness-from-node-modules-seedling-instead-of-copying-scripts-hooks-and-tests-into-the-consumers-tree.md`
("Run the harness from node_modules/seedling instead of copying scripts, hooks and tests into the
consumer's tree"). That draft deliberately left itself unresolved — "this needs a grill, not a
spec... would freeze guesses here" — and named its own precondition: wait until `apply-ownership`
lands so its `collision` outcome shows how much of this relocation is actually worth doing.
`apply-ownership` is now fully done (every issue under `.seed/issues/apply-ownership/issues/` is
`Status: done`), and it delivered exactly that evidence. The draft file itself is left untouched by
this spec; a human co-author should retire or cross-reference it once this spec is reviewed.

Today, `npx seedling apply` copies seedling's harness _code_ — everything in `dist-manifest.mjs`'s
`copy` tier under `scripts/`, `.claude/hooks/`, and `.seed/scripts/`/`.seed/ui/` — into the
consumer's own repo tree, alongside the genuinely consumer-owned config/discovery files. That
worked as long as the code being copied never collided with anything the consumer wrote themselves.
It doesn't hold: `apply-ownership`'s own spec documents a real collision in `velato` (a seedling
consumer) — velato has its own `scripts/setup.mjs`, importing its own `./lib/checks.mjs` and
`./lib/mcp-config.mjs`, and seedling ships a same-named, unrelated, generic `scripts/setup.mjs`
into that exact path. `apply-ownership`'s new ownership classes correctly _detect_ this now (it's
classified `collision` — a `harness`-class path present in the consumer's tree that apply never
recorded, so it never overwrites it and instead reports it for the consumer to resolve by hand),
but detection isn't a fix: nothing about the classes changes the fact that two unrelated files want
the same path. The only real fix is getting seedling's harness code out of the consumer's own
namespace entirely, which the ownership-class mechanism was never designed to do.

A second, independent cost of copying: every harness-code bug fix or improvement seedling ships
requires every consumer to re-run `apply` and reconcile whatever their tree has drifted into,
release after release — even for files no consumer has ever legitimately customized (that's what
`harness`-class already established: a local edit to one of these files was always drift, never a
customization worth keeping). Running that code straight from the already-present, already-current
`node_modules/seedling` install would make an ordinary `npm install`/`npm update` sufficient on its
own for that whole class of file, with no `apply`-time reconciliation needed at all.

## Solution

Harness _code_ — `scripts/`, `.claude/hooks/` (the decision logic in `.claude/hooks/lib/`, plus as
much of the CLI wrapper as can avoid being copied), `.seed/scripts/`, and `.seed/ui/` — runs
straight out of the already-installed `node_modules/seedling` git-dependency checkout instead of
being copied into the consumer's tree by `apply`. `.seed/scripts/lib/seed-tracker.mjs` and its
siblings already resolve the repo root from `process.cwd()` via `git rev-parse --show-toplevel`
(`scripts/lib/seed-git.mjs`'s `repoRoot`), so most of `.seed/scripts/` needs no change to run
correctly from a shared install; `.seed/ui/generator.mjs` and `server.mjs` do, since they currently
derive their repo root from their own file location instead (see Implementation Decisions).

The _discovery layer_ — `CLAUDE.md`/`.claude/rules/seedling.md`, `docs/agents/`,
`.claude/skills/`, and every `.seed/` _data_ path (tickets, the memory log, session bindings) —
keeps being applied into the consumer's tree exactly as today. Discovery has to live where tools
and humans already look for it; only executable code moves. `.seed/scripts/` vs. the rest of
`.seed/` is the same "code, not data" line the top-level `scripts/` vs. discovery split already
draws — `.seed/scripts/*.mjs` are the tracker's implementation, `.seed/issues/`, `.seed/memory/`,
and `.seed/.sessions.json` are the tracker's data.

Consumer-owned `config`-class and shared `merge`-class files (per `apply-ownership`'s ownership
classes) are entirely unaffected — they stay copied, since there's nothing to relocate for a file
the consumer genuinely owns or genuinely co-edits. This idea only changes what happens to
`harness`-class _code_ paths specifically.

## Approach

**Recommended:** Script-pointer + hook resolver shim (extends `MANIFEST.consumerScripts`'s existing
rename and `.claude/hooks/lib/session-start.mjs`'s existing upward dependency-resolution probe).
**Why:** It reuses two mechanisms already built and already shipping in this repo rather than
inventing new ones, and it fully closes the collision problem for `scripts/` (nothing is written to
`scripts/setup.mjs` at all anymore, so there is no path left to collide on) — at the cost of
`.claude/hooks/` keeping a small, fixed number of tiny delegator files in the consumer's tree
instead of reaching literal zero footprint there.

For everything invoked through `npm run <script>` (all of `scripts/*.mjs` and `.seed/scripts/*.mjs`
that consumers run directly — `setup`, `reap`, `sync-default-branch`, `seed:*`), stop copying the
file into the consumer's tree at all, and instead point the consumer's `package.json` script
straight at `node node_modules/seedling/<path>`. This generalizes a mechanism that already ships
today: `MANIFEST.consumerScripts`'s `{ from: 'test:scripts:consumer', as: 'test:scripts' }` entry
(added by `apply-ownership` ticket 09) already renames seedling's own `test:scripts:consumer` npm
script — literally `node node_modules/seedling/scripts/run-consumer-tests.mjs` — into the
consumer-facing `test:scripts` key, and `run-consumer-tests.mjs` already self-locates via
`import.meta.url` to work whether it's running from seedling's own checkout or from an installed
`node_modules/seedling`. Since `npm run` always sets its process `cwd` to the consumer's own
package root, the relative `node_modules/seedling/...` path is always valid here — no
`$CLAUDE_PROJECT_DIR`/worktree resolution problem exists for this half at all, because there is no
`npm run` indirection for `.claude/hooks/`.

`.claude/hooks/` is wired differently: `.claude/settings.json`'s hook `command` entries are literal
strings (`node $CLAUDE_PROJECT_DIR/.claude/hooks/<name>.mjs`) that Claude Code substitutes and
executes directly, with no `npm run` layer to guarantee a consumer-root `cwd`. And a worktree
(created _inside_ the main checkout at `.claude/worktrees/<slug>/`, per
`docs/agents/quality-gate-hooks.md`'s "Worktrees that inherit their parent's `node_modules`") has no
`node_modules` of its own, so a literal `$CLAUDE_PROJECT_DIR/node_modules/seedling/...` path
wouldn't exist there even though the package is genuinely reachable from that location — Node's own
module resolution walks upward past a worktree with no local `node_modules` to find its parent's,
exactly the mechanism `.claude/hooks/lib/session-start.mjs`'s `dependencyOwnerRoot`/
`probeDependencyOwner` already exploits (via `require.resolve('prettier')`) to detect an inherited
tree. So each `.claude/hooks/<name>.mjs` stays a tiny shipped file — but shrinks from a full CLI
wrapper to a ~10-line resolver shim that uses that same upward `createRequire(...).resolve(...)`
resolution to locate `node_modules/seedling`, then dynamically imports and delegates to the real
implementation living there, piping stdin/stdout through unchanged. `.claude/settings.json`'s
`command` strings need no change.

### Alternatives considered

- **Direct `$CLAUDE_PROJECT_DIR`-relative path, no resolver** — `.claude/settings.json`'s commands
  point straight at `node $CLAUDE_PROJECT_DIR/node_modules/seedling/.claude/hooks/<name>.mjs`, with
  no shim file of any kind, reaching true zero code footprint everywhere including
  `.claude/hooks/` — trade-off: true zero-footprint resolution at the cost of breaking exactly the
  case the mechanism exists to handle. A fresh worktree with no `node_modules` of its own has no
  file at that literal path yet, so `node` fails outright with "Cannot find module" — the very hook
  responsible for detecting and repairing an inherited-`node_modules` worktree
  (`session-start.mjs`) can never run in the first place to fix it, a bootstrapping failure.
- **Worktree-creation `node_modules` link** — extend `EnterWorktree`'s worktree-creation step (or
  an equivalent seam) to symlink/junction a `node_modules` directory into every new worktree,
  pointing at the parent checkout's, so plain `$CLAUDE_PROJECT_DIR`-relative paths resolve
  correctly everywhere with no per-hook resolver code at all — trade-off: uniform resolution
  matching the previous alternative's simplicity, at the cost of an approach `harness-hardening`
  ticket 36 already weighed and rejected for the adjacent inherited-dependencies problem, for a
  reason that applies here unchanged: a workspaces repo's hoisted links inside a linked
  `node_modules` still point at the parent checkout's own packages, so a worktree editing its own
  branch would silently resolve seedling's own hook code from the wrong install. Seedling also
  doesn't own the worktree-creation seam — `EnterWorktree` is a fixed built-in tool.

## User Stories

1. As a consumer bumping seedling, I want seedling's `scripts/setup.mjs` to never share a path with
   my own `scripts/setup.mjs`, so that `apply` stops reporting a collision on every release and I
   never risk `--force`-ing away my own script by mistake.
2. As a consumer, I want `npm run test:scripts` to keep running seedling's harness suite from
   `node_modules/seedling` (as it already does since `apply-ownership` ticket 09), so that this
   idea's `scripts/` relocation is recognizable as "the rest of `scripts/` now works the way
   `test:scripts` already does" rather than a new mechanism.
3. As a consumer, I want every other consumer-facing script (`setup`, `reap`,
   `sync-default-branch`, every `seed:*` command) to run from `node_modules/seedling` the same way,
   so that no `scripts/*.mjs` or `.seed/scripts/*.mjs` file is copied into my tree at all.
4. As a consumer, I want `npm run seed:ui` to keep reading and writing _my own_ `.seed/issues/`
   tree, not seedling's own dogfooding tickets, once the code that drives it lives in
   `node_modules/seedling`.
5. As a consumer, I want `.claude/hooks/`'s Stop-gate/session-start/etc. hook wiring to keep
   working correctly from inside a worktree under `.claude/worktrees/<slug>/`, exactly as it does
   today, even though the substantive hook logic no longer lives in my own tree.
6. As a consumer, I want my own edits to `.claude/hooks/lib/quality-gate-steps.mjs` (the one
   config-class file the gate runner reads) to still be respected once `run-quality-gate.mjs`
   itself runs from `node_modules/seedling`, so that my per-project reconfiguration of `GATE_STEPS`
   keeps working unchanged.
7. As a consumer, I want `CLAUDE.md`, `.claude/rules/seedling.md`, `docs/agents/`,
   `.claude/skills/`, and all of `.seed/`'s tracker data to keep landing in my own tree exactly as
   today, so that this relocation only ever touches executable code, never discovery or data.
8. As a consumer, I want a seedling release that only fixes a bug inside `.claude/hooks/lib/` or
   `scripts/lib/` to reach me via an ordinary `npm install`/`npm update`, with no `apply`-time
   reconciliation needed for that file at all.
9. As a maintainer, I want `dist-manifest.mjs`'s `copy`/`exclude`/`classes` tiers to reflect which
   paths still get copied (discovery, config, merge, the hook resolver shims) versus which ones now
   ship only as part of the installed package tree (the substantive `scripts/`, `.seed/scripts/`,
   and `.claude/hooks/lib/` logic) — mirroring how `*.test.mjs` files already moved to `exclude` for
   exactly this reason under `apply-ownership` ticket 09.
10. As a maintainer, I want the new decision documented as an ADR that narrows ADR 0001's "apply
    copies dist/ files in" clause for harness-class code specifically, the same way ADR 0003 already
    narrowed ADR 0001's `prepare`-script clause — written at implementation/grill time via
    `/domain-modeling`, not invented here.
11. As a maintainer running a dry run against a real consumer (the same verification shape
    `apply-ownership` ticket 12 used), I want to confirm the `scripts/setup.mjs` collision is
    actually gone in `velato` once this ships, not merely reclassified.
12. As a consumer working from a plain (non-worktree) checkout, I want none of this relocation to
    change my day-to-day experience at all beyond the file layout — every `npm run` command and
    every hook still does exactly what it did before.

## Implementation Decisions

- **`.seed/scripts/*.mjs`'s existing `process.cwd()`-based root resolution needs no change.**
  `seed-start.mjs`, `seed-close.mjs`, `seed-remember.mjs`, `seed-memory-state.mjs`,
  `seed-validate-memory.mjs`, and `seed-index.mjs` (via `lib/seed-index.mjs`) already resolve their
  target repo root as `repoRoot(process.cwd())`, which shells out to `git rev-parse
--show-toplevel` (`scripts/lib/seed-git.mjs`) — this correctly returns the _invoking_ worktree's
  own root regardless of where the script's own file lives, so these already work unmodified once
  the file itself moves into `node_modules/seedling`.
- **`.seed/ui/generator.mjs` and `server.mjs` need their root resolution changed.** Both currently
  derive `repoRoot` as `join(__dirname, '..', '..')` — two directories up from the file's own
  location. That's correct only while the file is copied to `<consumer>/.seed/ui/`; once it instead
  lives at `<consumer>/node_modules/seedling/.seed/ui/`, the same computation lands on
  `node_modules/seedling` itself rather than the consumer's root, and `seed-ui` would silently
  serve seedling's own dogfooding `.seed/issues/` tickets and write `data.json` into the installed
  package instead of the consumer's tree. Fix: switch both to the same `repoRoot(process.cwd())`
  pattern the rest of `.seed/scripts/` already uses — `npm run seed:ui` already sets `cwd` to the
  consumer's own package root, so this is a direct, mechanical port of an existing, proven pattern,
  not new design. `server.mjs`'s `VENDOR_FILES` (`marked`/`prismjs` paths) derive from the same
  `repoRoot`, so this one fix also keeps them pointed at the consumer's own installed
  `node_modules` — which still needs `marked`/`prismjs`/etc. merged into the consumer's
  `devDependencies` exactly as today (an unrelated, unaffected axis: `package`-class merging, not
  code placement).
- **`run-quality-gate.mjs`'s `GATE_STEPS` import becomes a dynamic, consumer-rooted import.**
  Today it's a static `import { GATE_STEPS } from './lib/quality-gate-steps.mjs'` — a sibling-relative
  import that only works because both files are copied into the same directory today. Once
  `run-quality-gate.mjs` runs from `node_modules/seedling/.claude/hooks/`, that relative import
  would resolve to seedling's own default `GATE_STEPS`, not the consumer's own edited copy —
  breaking exactly the reconfiguration point `.claude/hooks/lib/quality-gate-steps.mjs` exists for
  (it's `config`-class specifically because consumers edit it per-project — see that file's own
  header comment, and `dist-manifest.mjs`'s exclude-tier comment on why its own test never ships).
  Fix: resolve and
  dynamically `import()` `path.join(process.env.CLAUDE_PROJECT_DIR, '.claude/hooks/lib/quality-gate-steps.mjs')`
  instead — `quality-gate-steps.mjs` stays `config`-class and copied, so it's present in any
  worktree's own tree via git regardless of `node_modules` inheritance, the same way every other
  config-class file already is.
- **A new ADR narrows ADR 0001, written at implementation time.** Per `docs/agents/domain.md`, ADRs
  are created lazily via `/domain-modeling` as decisions resolve, not drafted inside a spec. The
  next ADR number (0009) should document this decision as narrowing ADR 0001's "apply copies
  `dist/` files in" clause for harness-class code paths specifically — the same relationship ADR
  0003 already has to ADR 0001's `prepare`-script clause. ADR 0001's git-URL-dependency model
  itself, and its treatment of every path that stays copied, are untouched.
- **`dist-manifest.mjs` needs a new relationship between the harness-code paths that stop being
  copied and the mechanism that currently guards against a forgotten registration.**
  `manifest-coverage.test.mjs` today fails the build if a tracked file under a `MONITORED_DIRECTORIES`
  entry reaches neither `copy` nor `exclude` — that guard still matters for every path that keeps
  any kind of manifest presence (the hook resolver shims, `quality-gate-steps.mjs`, discovery
  files); the exact shape of how a "ships via the installed package, not via apply" path gets
  recorded (a new tier, or reusing `exclude` with the same rationale `*.test.mjs` already uses) is
  an implementation detail for whoever builds this, not a design choice this spec needs to settle.

## Testing Decisions

- **Unit-test the hook resolver shim's own upward-resolution logic with an injected/fake
  `node_modules` layout**, the same injection style `.claude/hooks/lib/session-start.mjs`'s
  `probeDependency`/`probeDependencyOwner` params already use — `.claude/hooks/lib/session-start.test.mjs`'s
  existing coverage of worktree/workspaces/lockfile-mismatch shapes is the direct precedent for
  what shapes the shim's own tests need to cover (inherited-from-parent-worktree in particular).
- **Test the manifest/apply mechanics against the manifest and a scratch target directory**, the
  way `scripts/lib/manifest-coverage.test.mjs`, `scripts/lib/dist-apply.test.mjs`, and
  `scripts/lib/consumer-test-suite.test.mjs` already do, rather than requiring a real `npm install`
  into a scratch consumer for every test.
- **A dry run (or real run in a scratch clone) against a real consumer is still the right end-to-end
  check**, per `apply-ownership` ticket 12's own precedent — specifically re-verify that `velato`'s
  `scripts/setup.mjs` collision is actually gone, not merely reclassified.

## Out of Scope

- Where `.seedling-version`, `.seedling/base`, and `.seedling/conflicts` (the apply marker and
  per-consumer state store) live at a consumer's repo root — a separate, smaller ticket is being
  drafted in parallel under `harness-hardening` about exactly this, deliberately kept independent
  of this spec's code-placement question. See the Open Question below for where the two turned out
  to brush against each other during this exploration.
- `seedling adopt` — the reverse direction, turning a consumer's local fix into a patch upstream
  into seedling (named as related-but-separate in the draft ticket this spec absorbs).
- Changing ADR 0001's git-URL-dependency distribution model itself, or anything about how
  `config`/`merge`/`package`-class files are applied — this idea only changes what happens to
  `harness`-class _code_ paths.
- Authoring the actual ADR 0009 text — happens via `/domain-modeling` at grill/implementation time.
- The GitHub "Use this template" bootstrap flow (`template` branch, cloned directly rather than
  installed as a dependency) — per ADR 0003, it never depended on the `dist/`/apply mechanism this
  idea changes, and stays unaffected either way.

## Open Questions

- **Which of the weighed hook-wiring approaches to commit to, and the resolver shim's exact
  resolution mechanism.** Recommended default: the recommended approach above (script-pointer +
  resolver shim) — the two alternatives each have a concrete, already-identified flaw (a
  chicken-and-egg bootstrap failure on a fresh worktree; a rejected precedent from
  `harness-hardening` ticket 36 for the adjacent inherited-`node_modules` problem). Still open even
  within that approach: whether the shim resolves `node_modules/seedling` via a plain
  `require.resolve('seedling/package.json')`-style lookup, or whether seedling's own `package.json`
  needs an `exports` map naming stable subpaths for the shim to resolve against — a real API-surface
  decision (an `exports` map is a compatibility contract; a raw path join into the installed
  package's file layout is not) that this exploration didn't need to settle to recommend the
  overall shape.
- **Whether this relocation should land before or entangled with the parallel
  `.seedling-version`/`.seedling/base` placement ticket.** Not deciding this per this spec's own
  brief, but worth surfacing precisely: today's `.seedling-version` marker records `files: {
path: hash }` for every path `apply` writes, including every `harness`-class path (used to tell
  "seedling wrote this, safe to overwrite" apart from a collision). Once harness-class _code_ paths
  stop being written into the consumer's tree at all, there's nothing left for the marker to record
  for them — the marker (and, to a lesser extent, `.seedling/base`, which only `merge`-class paths
  ever populate) shrinks to cover only `config`/`merge`-class paths. Recommended default: land this
  relocation spec's tickets first, since `apply-ownership` was itself sequenced the same way and the
  marker/base-store ticket's authors should design against the smaller post-relocation state rather
  than the current one — but this is a sequencing call for whoever is driving both, not something
  this exploration can settle unilaterally.

  _2026-09-11: consumer-ownership shipped the retirement mechanism this question was reaching for —
  a marker-recorded path leaving the manifest comes out **Removed** or **Orphaned** (CONTEXT.md),
  keyed off `MANIFEST.retired`. A grill of this relocation should start from that mechanism for its
  own code paths rather than re-deriving one._

## Further Notes

Firmest parts of this draft: the `scripts/`/`.seed/scripts/` relocation via generalizing the
`test:scripts:consumer`→`test:scripts` rename, and the `.seed/ui` root-resolution fix — both extend
a mechanism that's already built, already shipped, and already proven in this exact repo, and both
fully resolve the motivating `scripts/setup.mjs` collision. Open questions 2 ("where does the
consumer's config module live") and 3 ("what does `seed:ui` write, and where") from the draft
ticket this spec absorbs turned out to be answerable straight from the code — `quality-gate-steps.mjs`
stays `config`-class/copied and just needs a dynamic instead of static import, and `seed:ui`'s break
is a concrete, already-diagnosed bug in `repoRoot` derivation with a known fix — so neither survives
as an Open Question here. Question 4 ("which ADR supersedes half of ADR 0001") resolves to "a new
one, written later, the same way ADR 0003 already narrowed ADR 0001 once" rather than naming an
ADR that already exists.

Shakiest part: the `.claude/hooks/` resolver shim is a real design surface with no existing
implementation to point at — `session-start.mjs`'s upward `require.resolve` walk is proven as a
_diagnostic probe_ (does dependency X resolve, and from where), not yet exercised as the _primary_
mechanism a hook uses to find and load its own real implementation. Worth a second look once a
prototype exists, particularly around what happens when the resolution fails outright (a truly
broken install, as opposed to an inherited-but-valid one) — this spec doesn't work out that failure
mode's behavior.
