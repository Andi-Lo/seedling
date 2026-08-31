---
State: effort
---

## Problem Statement

Seedling is currently distributed only as a GitHub template repo: "Use this template" (or a plain clone) makes a one-time, disconnected copy. Once a consuming project exists, there is no way to pull in later improvements to seedling's tooling — e.g. an improved `.seed/ui` viewer, a fixed hook, a new `docs/agents/*.md` convention — short of manually diffing and re-copying files by hand. The consuming repo also inherits seedling's own dogfooding content (its `CONTEXT.md`, its `.seed/issues/*` tickets, its `README.md`) as part of the clone, none of which belongs in a fresh project.

## Solution

Seedling ships two curated things instead of one repo snapshot:

- A **build step** that assembles a `dist/` directory containing only the generic, reusable tier of seedling (tooling, hooks, docs, config) — stripped of seedling's own project-specific content — per the four-tier manifest recorded in [docs/adr/0001-distribution-via-git-url-dependency.md](../../../docs/adr/0001-distribution-via-git-url-dependency.md).
- An **apply script**, invoked as `npx seedling apply`, that copies `dist/`'s contents into a consuming repo — on first run to scaffold, and on later runs to update — using a skip-and-report policy so local edits to seedling-owned files are never silently clobbered.

Seedling is consumed as a git-URL npm dependency (`"seedling": "github:<owner>/seedling#<tag>"`), no package registry involved. The GitHub "Use this template" bootstrap flow is unified to start from the same `dist/`-shaped content (via a `template` branch), so there is exactly one canonical definition of "what a consumer starts with," not two.

## User Stories

1. As a seedling maintainer, I want a `npm run build` command that produces `dist/`, so that I have one place that defines exactly what ships to consumers.
2. As a seedling maintainer, I want `dist/` excluded from version control, so that it never drifts out of sync with the source files it's generated from.
3. As a seedling maintainer, I want `dist/` to be rebuilt automatically via npm's `prepare` hook when installed from a git URL, so that consumers always get a freshly-built `dist/` for the tag they installed, without me needing to remember a manual build-and-commit step.
4. As a new project owner, I want to scaffold a fresh repo from seedling's template branch, so that I start from the same curated tooling every consumer gets, without inheriting seedling's own tickets, glossary, or README.
5. As a project owner who already has a package.json, I want to add seedling as a git-URL dependency and run `npx seedling apply`, so that I can bring seedling's tooling into an existing repo without starting over.
6. As a project owner, I want `npx seedling apply` to write a marker file recording what was applied, so that future updates can tell what changed upstream versus what I changed locally.
7. As a project owner, I want to bump the git ref in my seedling dependency and re-run `npx seedling apply`, so that I pull in seedling's latest tooling improvements (e.g. a `.seed/ui` update) into my project.
8. As a project owner who has customized a seedling-owned file (e.g. tweaked `docs/agents/quality-gate-hooks.md` or added a case to `.claude/settings.json`'s hooks), I want `apply` to leave that file alone on update, so that my customization isn't silently overwritten.
9. As a project owner in the situation above, I want `apply` to tell me which files it skipped, so that I know what to review and reconcile manually.
10. As a project owner, I want my own `package.json` scripts and dependencies preserved when I run `apply`, so that seedling's `scripts`/`devDependencies` entries merge in without deleting anything I added myself.
11. As a project owner, I want `apply` to be something I run deliberately, not something that fires during a routine `npm install`, so that file writes to my repo only happen when I ask for them.
12. As a seedling maintainer, I want a script that rebuilds the `template` branch from `dist/` before each tagged release, so that "Use this template" and `npx seedling apply` always agree on what a fresh project looks like.
13. As a project owner scaffolding for the first time, I want `apply`'s first run to create every file cleanly and write the initial marker, so that the first apply and later updates go through the same code path with predictable behavior.
14. As a seedling maintainer, I want the package renamed from `ai-starter` to `seedling` in `package.json`, so that a consumer's dependency entry reads `"seedling": "github:..."` instead of the mismatched `"ai-starter": "github:..."`.
15. As a project owner, I want the README to explain both the bootstrap flow (template branch) and the update flow (`npx seedling apply`), so that I know which to use and when.

## Implementation Decisions

- **`package.json` rename**: `name` changes from `ai-starter` to `seedling`. No other identity fields change.
- **`dist/` manifest**, four tiers (full file-level list in ADR 0001):
  - **Ship as-is** — copied verbatim: `.claude/settings.json`, `.claude/launch.json`, `CLAUDE.md`, all of `docs/agents/*.md`, `scripts/` (sync-skills + lib), `.seed/scripts/` (seed-new-issue, seed-validate-issues, seed-index, lib), `.seed/ui/` (generator, server, `public/*.js`/`*.css`/`*.html`, excluding `data.json`), `eslint.config.js`, `.prettierrc.json`, `.prettierignore`, `.env.example`, `.nvmrc`, `.gitattributes`, `.gitignore`.
  - **Ship as empty stubs** — structure only, no seedling-specific content: `CONTEXT.md` (blank template), `docs/adr/.gitkeep`, `.seed/issues/.gitkeep`, `.seed/ui/public/data.json` (regenerated by `seed:index`/`seed:ui`, never copied).
  - **Merged, not overwritten**: `package.json` — only the `scripts` and `devDependencies` keys are merged into the consumer's existing file; every other key (`name`, `private`, consumer's own `dependencies`, etc.) is left untouched.
  - **Excluded entirely**: `README.md`, `docs/migration/scratch-to-seed.md`, every `.seed/issues/<feature-slug>/` directory and its contents, `.seed/issues/INDEX.md`, `src/.gitkeep`.
- **Build module**: a pure `planBuild(manifest, sourceEntries)` function returns a list of `{copy | stub | exclude}` operations without touching the filesystem; an impure `buildDist({sourceDir, outDir})` executes that plan. Mirrors the `planSync`/`syncSkills` split already used by `scripts/lib/skills-sync.mjs`.
- **Build trigger**: `npm run build` runs `buildDist()`. `dist/` is listed in `.gitignore` and never committed. `package.json`'s `prepare` script runs the same build, so npm builds `dist/` automatically whenever seedling is installed from its git URL (this is npm's standard mechanism for git dependencies that ship generated output).
- **Distribution channel**: git-URL npm dependency only, no registry (public or private). A consumer's dependency entry is `"seedling": "github:<owner>/seedling#<tag>"`, where `<tag>` is a seedling release tag (semver-style, e.g. `v1.0.0`).
- **Apply module**: a pure `planApply(distFiles, targetState, classify)` function returns `{toCreate, toUpdate, skip, mergePackageJson}` given the `dist/` file list, the target repo's current file state, and a `classify(path)` callback that reports whether a target file is `missing`, `matchesLastApplied` (safe to update), or `locallyEdited` (diverges from the checksum recorded for it at last apply — skip). An impure `applyDist({distDir, targetDir, dryRun})` wraps it and performs the actual writes. Mirrors the `planSync`/`syncSkills` split in `scripts/lib/skills-sync.mjs`, including `dryRun` support.
- **Version marker**: `.seedling-version`, written to the consumer repo root on every successful apply. Records the applied git ref/tag and a per-file checksum for every file `apply` wrote, so the next run's `classify` can distinguish "unchanged since last apply" from "edited locally."
- **`package.json` merge logic**: outside the pure/impure split above — a dedicated merge step reads the consumer's `package.json`, adds/updates only the keys under `scripts` and `devDependencies` that `dist/`'s `package.json` fragment defines, and writes the result back. Never touches `name`, `private`, `dependencies`, or any script/dep key it doesn't own.
- **CLI**: `package.json` gets a `bin` entry (e.g. `seedling`) so `npx seedling apply` invokes the apply flow once seedling is installed as a dependency. First run and update run go through the same `applyDist` call — the only difference is whether `.seedling-version` already exists.
- **Trigger discipline**: `apply` is only ever invoked manually. No `postinstall` hook triggers it — routine `npm install` in a consumer repo never writes seedling-owned files.
- **Bootstrap unification**: a release-process script rebuilds a `template` branch from a fresh `buildDist()` run before each tagged release. GitHub's "Use this template" is configured to clone that branch instead of seedling's own development branch. Seedling's own ongoing development is unaffected — it continues on its normal branch with its own dogfooding content intact.
- **Documentation**: README documents both the bootstrap path (Use this template → `template` branch) and the update path (add the git-URL dependency → `npx seedling apply`), and reflects the `seedling` package name. Links out to ADR 0001 rather than re-explaining the rationale inline.

## Testing Decisions

- Both `planBuild` and `planApply` are pure functions (inputs in, plan out, no filesystem access) — test them directly with plain arrays/objects and fake `classify` callbacks, no temp directories needed. Prior art: `planSync` in `scripts/lib/skills-sync.test.mjs`.
- `buildDist` and `applyDist` are thin, impure wrappers — test them against real temporary directories created with `mkdtempSync`, cleaned up in a `finally` block. Prior art: `syncSkills`'s filesystem tests in `scripts/lib/skills-sync.test.mjs` (create/leave-alone/dangling/prune/dry-run cases).
- Cover for `planApply`/`applyDist`: file missing → create; file matches last-applied checksum → update; file locally edited → skip and appear in the report; `dryRun` → plan computed but no filesystem writes.
- Cover for the `package.json` merge step separately from the general apply flow: seedling-owned script key added, seedling-owned script key updated, consumer-added script key left alone, consumer's own `dependencies` untouched.
- Cover for `planBuild`/`buildDist`: each of the four manifest tiers produces the right `dist/` shape — as-is files copied byte-for-byte, stub files present but empty/templated, merge-tier `package.json` fragment contains only `scripts`/`devDependencies`, excluded files absent from `dist/` entirely.
- End-to-end verification (tracked as its own issue, not a unit-test module): tag a real release, install via the git URL in a scratch consumer repo, confirm `prepare` builds `dist/`, `npx seedling apply` succeeds on first run, and a second `apply` run after locally editing one file correctly skips-and-reports it.
- No tests planned for the `template`-branch release script beyond a manual verification step (it pushes to a git branch, which is a release-process action rather than a pure/impure function pair).

## Out of Scope

- Publishing to any npm registry (public or private) — explicitly rejected in ADR 0001.
- Automatic updates via `postinstall` or any other non-manual trigger.
- Three-way merge or conflict-marker resolution for locally-edited files — skip-and-report only.
- Git submodule or git subtree distribution — rejected alternatives, see ADR 0001.
- Multi-version support (e.g. applying an intermediate upgrade path across several skipped tags) — `apply` always applies whatever `dist/` the currently-pinned tag produces; no changelog-driven migration steps between versions.
- Changes to `.seed/`'s own domain vocabulary (`Feature`, `Issue`) — unrelated to this effort.

## Further Notes

- The `dist/` manifest is maintained by hand as new files are added to seedling's tooling tier — nothing enforces the ship-as-is/stub/merge/exclude split automatically. A future contribution that adds a new generic file to seedling must remember to add it to the manifest, or it silently won't ship.
- A consumer who heavily customizes a seedling-owned file permanently opts that file out of future automatic updates (skip-and-report never re-offers an overwrite); reconciling it against upstream is a manual exercise the tooling doesn't currently assist with.
- Full rationale and rejected alternatives (git submodule, git subtree, public/private npm registry, automatic postinstall, live filtering without a `dist/` build) are recorded in [docs/adr/0001-distribution-via-git-url-dependency.md](../../../docs/adr/0001-distribution-via-git-url-dependency.md) — refer to it rather than re-litigating those choices here.
