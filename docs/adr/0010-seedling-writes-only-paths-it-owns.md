# Seedling writes only paths it owns

From v5, seedling never writes a file the consumer also writes. It installs and updates itself by
replacing the paths it owns wholesale, so an update needs no merge, no conflict report, and no
record of what an earlier version wrote. Decided 2026-10-27 while grilling the v5 scope.

Bumping the version was never the hard part of a v4 update. The work came afterwards: `apply`
copies harness code into `scripts/`, `.claude/hooks/`, and `.seed/scripts/`, and merges into
files the consumer also edits — `package.json`'s scripts and devDependencies, `.gitignore`,
`.prettierignore`, `.claude/settings.json`, and gate configuration written as code. Every one of
those files invites a conflict or a collision; `velato`'s own `scripts/setup.mjs` and `drafty`'s
edit to `scripts/lib/release.mjs` are the recorded cases. About 6,700 lines of ownership classes,
base store, three-way merge, and resolvers exist only to reconcile them.

## The rule

`npx -y github:Andi-Lo/seedling#<tag> sync` is the only way in, for a new project and an existing
one alike. It writes:

- `.claude/skills/seed/` — the **Seed bundle** ([ADR 0011](0011-the-workflow-ships-as-one-seed-skill-bundle.md)).
- `.claude/rules/seedling.md` and `.github/instructions/seedling.instructions.md`, both generated
  from one short source: a pointer to `/seed`, where the tracker lives, the findings rule, and the
  writing rules.
- The **Frozen hook block** in `.claude/settings.json`.
- Consumer paths that are missing — `.seed/issues/`, `.seed/memory/`, `.seed/config.json`,
  `CONTEXT.md`, `docs/adr/` — created once and never written again.

The bundle is committed, so every worktree, cloud session, and CI job runs the version the branch
pins. The tag passed to `sync` is the pin; `.claude/skills/seed/VERSION` records it.

Seedling never writes `package.json`, `.gitignore`, `.gitattributes`, lint or format
configuration, `.nvmrc`, `CLAUDE.md`, `AGENTS.md`, or `.github/copilot-instructions.md`. Its local
state lives in `.seed/.local/`, which carries its own `.gitignore`; the memory log's `merge=union`
attribute lives in a nested `.seed/.gitattributes`.

`.claude/settings.json` is the one shared file left, because Claude Code reads project hooks from
nowhere else. Seedling writes one entry per hook event — `node .claude/skills/seed/scripts/seed.mjs
hook <Event>` — and dispatches to its hooks inside the bundle, so the block's content stays the
same across releases. GitHub Copilot's harness reads the same block: PascalCase event names give it
Claude-shaped payloads and the same decision fields. Every hook is safe to run twice, and `seed
close` stays the real gate ([ADR 0007](0007-a-rule-that-must-hold-everywhere-lives-in-text.md)).

## Considered Options

- **Run the harness from `node_modules/seedling`** (the `harness-node-modules` spec) — rejected. It
  needs a `package.json`, which the Maven repos seedling should serve do not have. A fresh worktree
  has no `node_modules`, so `npx seedling` either resolves the parent checkout's copy or downloads
  an unrelated `seedling` package from the public registry. It also keeps the `package.json`
  scripts merge.
- **Ship as a Claude Code plugin or an agent plugin** — deferred to after v5 (draft 03). Claude
  Code and Copilot both install the plugin format, but that means two plugin systems moving fast:
  VS Code marks hooks preview and marketplaces experimental, and an organization can disable
  plugins outright. Files committed to the repo need no install that a policy can block.
- **Port the harness to pi** — rejected. It changes the host, not the distribution problem, and
  trades one lock-in for another while Copilot is the tool at work.
- **A separate hook file per tool**, each guarded to run only in its own tool — rejected. Copilot
  already reads `.claude/settings.json`, so a second file double-fires, and telling the tools apart
  depends on environment variables neither documents as stable.
- **Keep the `template` branch** — rejected. It is a second distribution path to release and test,
  it assumes a Node project, and it ships configuration the consumer owns.

## Consequences

- This supersedes [ADR 0001](0001-distribution-via-git-url-dependency.md) and [ADR
  0003](0003-build-dist-at-apply-time.md). The `harness-node-modules` approach is not built.
- `dist-build`, `dist-apply`, the manifest and its ownership classes, the base store, the
  conflicts directory, collision detection, `backfill-base`, the force and interactive resolvers,
  `migrate-claude-md`, Ownership headers and their parity tests, the `template` branch, and
  `release:template-branch` all retire with v4.
- An update is deliberate: no auto-update and no lockfile, only the tag passed to `sync`.
- A consumer's Prettier or ESLint may scan files under `.claude/skills/seed/`. Each code file
  carries an `eslint-disable` header; a formatter rewrite is lost on the next `sync` and does no
  harm.
- `npx -y github:Andi-Lo/seedling#<v5 tag> migrate` moves a v4 consumer. Dry run by default, it
  uses the v4 marker's hashes to delete only what `apply` wrote (**Removed**), leaves edited files
  in place (**Orphaned**), converts `quality-gate-steps.mjs` into `.seed/config.json`, removes
  seedling's script keys from `package.json` where their values are unchanged, leaves
  devDependencies alone, and hands skills that leave seedling over to the consumer. It is deleted
  in v6.
- Copilot support rests on behaviour the docs describe but this repo has not yet tested: PostToolUse
  tool names, and whether VS Code's Local harness needs `chat.useClaudeHooks`.
