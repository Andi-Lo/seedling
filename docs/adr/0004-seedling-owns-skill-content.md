# Seedling owns Skill content, not just a mechanism for fetching it

The **Skill**s that drive this repo's own workflow — `implement`, `grill-with-docs`, `tdd`, and the rest — lived outside it, in a personal collection (`Andi-Lo/agents`, itself vendoring most of its set from Matt Pocock's MIT-licensed [mattpocock/skills](https://github.com/mattpocock/skills)) that consumers symlinked or hand-vendored into place. That meant the harness shipped no Skills at all: it documented its data model and quality gates but never the workflow the Skills themselves encode, so a Skill could drift against seedling's own conventions — reference `.seed/` paths that changed, or a doc layout that moved — with nothing to catch it. This ADR moves the set into `skills/` at the repo root, shipped through `apply`'s new directory tier (see [scripts/lib/dist-manifest.mjs](../../scripts/lib/dist-manifest.mjs)), so it is versioned, tested, and released on the same footing as a hook or a tracker script.

## Considered Options

- **Content stays upstream in `Andi-Lo/agents`; seedling ships only a vendoring mechanism plus a contract test** — rejected. Every harness-coupled Skill needs editing anyway (`.seed/` paths, the close-out ritual ticket 05 adds), so a fetch-only mechanism still requires a round trip through a third repo for every seedling-driven change. A contract test can fail seedling's own build when a Skill drifts, but it can't fix a repo it doesn't own — the fix still has to land upstream, then get re-fetched. Owning the files removes that round trip entirely, and upstream's own stated intent (both `mattpocock/skills` and `Andi-Lo/agents`) is that copies are edited by whoever adopts them — which is exactly what seedling does.
- **Keep the symlink-based `sync-skills` mechanism ([scripts/archive/sync-skills/](../../scripts/archive/sync-skills/)) as the distribution path** — rejected. Symlinks only resolve on the machine that created them, so the mechanism structurally cannot serve cloud or ephemeral sessions. That gap is exactly why consumers (e.g. velato's `scripts/vendor-skills.mjs`) had already started writing their own per-project vendoring instead of relying on it — the harness shipping the content directly removes the need for every consumer to reinvent that script.
- **Hand-list all 91 files across the 32 Skill directories in the existing flat `copy` tier** — rejected. A third of those files are nested below the top level (bundled references, format templates, agent definitions); hand-listing would nearly triple the manifest and make the likeliest failure mode "a Skill ships whose `SKILL.md` links to a file that didn't come with it" — present, invoked, quietly broken, and easy to miss in review. A directory entry ships the whole tree as one line instead.

## The new approach

`MANIFEST.directories` (see [scripts/lib/dist-manifest.mjs](../../scripts/lib/dist-manifest.mjs)) lists `{ from: 'skills', to: '.claude/skills' }`, shipped wholesale by `buildDist`'s new `copyDir` op ([scripts/lib/dist-build.mjs](../../scripts/lib/dist-build.mjs)), rather than a hand-listed file per manifest entry. The `from`/`to` split matters: this repo's own source of truth lives at `skills/<skill-name>/` (a plain, browsable top-level directory), but a Skill only exists to Claude Code at `.claude/skills/<skill-name>/` — so the tier renames the tree in flight rather than mirroring it verbatim. [scripts/lib/dist-apply.mjs](../../scripts/lib/dist-apply.mjs)'s apply-side logic needed no change beyond that: it already treats the built `dist/` tree as ground truth via a recursive file listing, so a directory that ships as a whole tree in `dist/` applies exactly like any other file. Scope is deliberately narrow — `skills/` is the only directory tier; every other tier (`copy`, `stub`, the new `exclude`) stays an explicit list, because the manifest's virtue is that shipping is a deliberate act, and only Skill content has both the file count and the "broken if incomplete" failure mode that justifies the exception.

The set itself is 32 Skills: the 30 curated in velato's `scripts/vendor-skills.mjs`, minus `setup-matt-pocock-skills` (its whole job is interviewing the user and writing the `.seed/agents/docs/` contract files seedling now ships directly — see [.seed/agents/docs/domain.md](../../.seed/agents/docs/domain.md) and [.seed/agents/docs/issue-tracker.md](../../.seed/agents/docs/issue-tracker.md)), plus `to-questionnaire`, `wizard`, and `teach`, which close the `ask-matt` router's three dangling `/skill` references to Skills nobody had vendored. `skills/LICENSE` carries the upstream MIT notice, naming Matt Pocock as the original copyright holder.

Consequences of this specific mechanism:

- A new Skill folder added anywhere under `skills/` ships automatically on the next build — no manifest edit needed, and nothing to forget.
- The flat tier keeps its existing hand-listing discipline, now backstopped by `scripts/lib/manifest-coverage.test.mjs`: a file added under `.claude/hooks`, `docs/agents`, `scripts`, `.seed/scripts`, or `.seed/ui` fails the build unless it's listed in `MANIFEST.copy` or named in the new `MANIFEST.exclude` with a reason.
- Realigning the harness-coupled Skills (the ones referencing `.seed/` paths and `.seed/agents/docs/`) to seedling's actual conventions, and enforcing that alignment with a contract test, is deliberately deferred to the next ticket — this one ships the set as vendored.

## Consequences

- Skill content is versioned and released alongside the tooling it drives: a Skill that needs a `.seed/`-specific fix lands in the same PR, the same tag, the same `apply`.
- Seedling now carries a real dependency on `Andi-Lo/agents`/`mattpocock/skills`' license terms going forward — any future addition to `skills/` from that lineage needs the same MIT-notice discipline this ticket establishes.
- Consumers lose the `sync-skills` npm script and its `SKILLS_SOURCE_DIR`/`SKILLS_TARGET_DIR` env vars; anyone relying on the old symlink-to-a-personal-library workflow gets the vendored set through `apply` instead, with local edits protected the same way every other seedling-owned file is (see [ADR 0003](0003-build-dist-at-apply-time.md)'s checksum mechanism).

- **Narrowed for v5 (2026-10-27):** [ADR 0011](0011-the-workflow-ships-as-one-seed-skill-bundle.md)
  ships the workflow as one `/seed` Skill bundle. Seedling owns its workflow's Skill content, not
  a general Skill library; Skills outside the workflow leave the shipped set.

## Addendum: making `skills/` discoverable inside seedling's own repo

**Superseded for v5 (2026-10-27)** by [ADR 0011](0011-the-workflow-ships-as-one-seed-skill-bundle.md):
the bundle is edited in place under `.claude/skills/seed/`, so `skills/`, the mirror, and its
drift test retire.

The `directories` tier above ships `skills/` to a _consumer's_ `.claude/skills/` at apply time. It does nothing for seedling's own checkout: this repo never runs `apply` against itself, so `.claude/skills/` never existed here, and every session working on seedling ran without the Skill set seedling ships — including `code-comments`, which would have caught the comment-style drift ticket 10 later had to clean up.

Considered options for closing that gap:

- **A symlink from `.claude/skills/` to `skills/`, local-only** — rejected for the same reason the retired `sync-skills` mechanism was: a symlink only resolves on the machine that created it, so cloud and ephemeral sessions — which check out the repo fresh with no chance to run a local setup step — would see an empty or broken `.claude/skills/`, right back where this repo started.
- **Generate `.claude/skills/` from `skills/` in a setup or preflight step, left gitignored** — rejected because it needs the step to have already run. A fresh clone or an ephemeral session that starts working before any install/setup step fires is exactly the failure mode ticket 01 in this same effort exists to catch elsewhere; reproducing it here for Skills specifically would be the same gap under a different name.
- **Commit `.claude/skills/` as a real, generated copy** — chosen. It works in the main checkout, in every worktree (both are just git checkouts of tracked files), and for cloud/ephemeral sessions, with no dependency on a personal machine or an already-run step. The cost is 92 duplicated files in git, which is the same trade the `directories` tier above already accepted for the consumer-facing copy.

`scripts/generate-claude-skills.mjs` (backed by `scripts/lib/skills-mirror.mjs`) rewrites `.claude/skills/` from `skills/` byte-for-byte; `npm run skills:sync` runs it. `skills/` remains the only place a Skill is hand-edited — `.claude/skills/` is never touched directly, and `.prettierignore` excludes it from `npm run format` so the formatter can't silently desync the two. `scripts/lib/skills-mirror.test.mjs` asserts the two trees are identical against the real repo state; it runs under `npm run test:scripts`, which the `Stop` gate already runs on every turn (see `.seed/agents/docs/quality-gate-hooks.md`), so a drift between `skills/` and `.claude/skills/` fails loudly instead of rotting silently the way the manifest coverage and the README script table both did before their own contract tests existed.
