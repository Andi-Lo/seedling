# Distribute seedling as a git-URL npm dependency with a curated dist/ and manual apply script

**Superseded for v5 (2026-10-27)** by [ADR 0010](0010-seedling-writes-only-paths-it-owns.md):
`sync` replaces the git-URL dependency, `dist/`, and `apply`, and seedling writes only paths it
owns. This record still describes v4.

Consuming repos need a way to pull in future seedling improvements (e.g. `.seed/ui` getting better) without seedling becoming an unmanageable copy-paste fork. We chose: publish no package to any registry; a consumer depends on seedling directly via a git URL pinned to a tag (`"seedling": "github:<you>/seedling#v1.2.0"`), npm's `prepare` hook builds a curated `dist/` from that tag (stripping seedling's own dogfooding content — its `CONTEXT.md`, `.seed/issues/*`, `README.md` — down to the generic tooling/docs tier), and the consumer runs a manual `npx seedling apply` to copy `dist/` files in. `package.json` is merged (only `scripts`/`devDependencies`), every other file uses skip-and-report on drift: if a file differs from what was last applied, it's left alone and listed for manual review, never silently overwritten. The GitHub "Use this template" bootstrap flow is unified with this same `dist/` build via a `template` branch, so first-time scaffolding and later updates start from one canonical manifest.

## Considered Options

- **Git submodule** — rejected because seedling's files (`CLAUDE.md`, `.claude/`, `package.json`) must live at the consumer's repo root, and a submodule can only own its own subdirectory.
- **Git subtree** — rejected because it has no per-file merge/overwrite/skip policy; a subtree pull would clobber the consumer's own `package.json` scripts and deps.
- **Public npm registry** — rejected for now; this is a personal template, and a registry adds publishing ceremony without a concrete need for semver ranges or npm's audit tooling.
- **Private registry (GitHub Packages)** — rejected; requires consumer CI to hold an auth token just to `npm install`.
- **Automatic apply via consumer's `postinstall`** — rejected in favor of a manual command; updates should be a deliberate action, not a side effect of routine `npm install`.
- **Live filtering by the apply script against the raw repo** (no `dist/` build step) — rejected; the exclusion list would live far from the content it excludes and would drift as the repo grows.

## Consequences

- Every seedling change that should ship needs a tagged release; there's no continuous/automatic propagation to consumers.
- The `dist/` manifest (what's generic vs. project-owned) must be kept in sync by hand as new files are added to the tooling tier — nothing enforces the split automatically.
- Consumers who heavily customize a seedling-owned file lose automatic updates to that file going forward (skip-and-report never overwrites); they must reconcile manually. **Narrowed (2026-08-30):** harness-hardening ticket 31 upgrades skip-and-report to a three-way merge — a locally edited file whose edit and the upstream change touch different lines merges automatically, and only a genuine conflict (or a file that diverged before the merge feature shipped) still falls back to skip-and-report. **Narrowed further (2026-09-03):** the apply-ownership spec (`.seed/issues/apply-ownership/spec.md`) splits shipped files by ownership class. This consequence no longer holds for a `harness`-class file — there's no legitimate customization to lose, so a local edit is overwritten and reported as `overwrote` instead of preserved. It stays true only for a `merge`-class conflict, and even there a consumer now has a way out: `seedling apply --force`/`--interactive` to resolve it, or `seedling backfill-base` to unstick a file that predates the base store.
- `dist/` must stay out of git (it's a build artifact seedling itself regenerates via `npm run build`), but npm's git-dependency install packs the checkout using the same file-selection rules as `npm publish` — and falls back to `.gitignore` for that when no `.npmignore` exists. Without a `.npmignore` that keeps `/dist/` visible (unlike `.gitignore`), `prepare` builds `dist/` successfully but npm strips it right back out before the consumer ever receives it, silently breaking every install. `.npmignore` mirrors `.gitignore` minus the `/dist/` rule for exactly this reason — don't add `/dist/` to it.
