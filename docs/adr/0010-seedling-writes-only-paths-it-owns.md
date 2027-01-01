# Seedling writes only paths it owns

From v5, seedling never writes a file the consumer also writes. It installs and updates itself by
replacing the paths it owns wholesale, so an update needs no merge, no conflict report, and no
record of what an earlier version wrote. Decided 2026-10-27 while grilling the v5 scope.

Bumping the version was never the hard part of a v4 update. The work came afterwards: `apply`
copied harness code into `scripts/`, `.claude/hooks/`, and `.seed/scripts/`, and merged into files
the consumer also edits — `package.json`'s scripts and devDependencies, `.gitignore`,
`.prettierignore`, `.claude/settings.json`, and gate configuration written as code. Every one of
those files invites a conflict or a collision; `velato`'s own `scripts/setup.mjs` and `drafty`'s
edit to `scripts/lib/release.mjs` are the recorded cases. About 6,700 lines of ownership classes,
base store, three-way merge, and resolvers existed only to reconcile them.

## The rule

`npx -y github:Andi-Lo/seedling#<tag> sync` is the only entry point, for a new project and an
existing one alike.

- **Wholesale replacement of owned paths.** For each selected **Host**, `sync` replaces seedling's
  **Seed bundle** ([ADR 0011](0011-the-workflow-ships-as-one-seed-skill-bundle.md)), generated
  always-on rules, and any **Host shim** entry wholesale. The bundle is committed with its release
  tag in `VERSION`, so every worktree, cloud session, and CI job runs the version the branch pins.
- **Create consumer paths once.** Missing consumer paths (`.seed/issues/`, `.seed/memory/`,
  `.seed/config.json`, `.seed/.local/`, `.seed/.gitattributes`, `CONTEXT.md`, `docs/adr/`) are
  created once and never rewritten.
- **Never touch consumer files.** Seedling never writes `package.json`, `.gitignore`,
  `.gitattributes`, lint or format configuration, `.nvmrc`, `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`,
  or `.github/copilot-instructions.md`.
- **Shared hook files are the sole exception.** Where a Host reads workspace hooks from a single
  shared file (`.claude/settings.json`, `.agents/hooks.json`), seedling owns only its isolated
  block inside it, leaves all consumer entries intact, and fails before writing anything when the
  file is not valid JSON. Every hook is safe to run twice, and `seed close` stays the real gate
  ([ADR 0007](0007-a-rule-that-must-hold-everywhere-lives-in-text.md)).

Each Host's exact paths and flags live in `ARCHITECTURE.md` and `README.md`.

## Considered Options

- **Run the harness from `node_modules/seedling`** (the `harness-node-modules` spec) — rejected. It
  needs a `package.json`, which non-Node repos do not have. A fresh worktree has no `node_modules`,
  so `npx seedling` either resolves the parent checkout's copy or downloads an unrelated package
  from the public registry, and it keeps the `package.json` scripts merge.
- **Distribute as an installed plugin or registry package** (Claude/Copilot plugins, pi packages,
  Antigravity Marketplace plugins) — rejected. External plugin systems move independently of
  seedling's pinned branch commit, require separate installation or a registry, and can be disabled
  by organization policy. Committed files keep every Host's bundle and shim pinned with the repo.
- **A separate hook file per tool**, each guarded to run only in its own tool — rejected. Copilot
  already reads `.claude/settings.json`, so a second file double-fires, and telling the tools apart
  depends on environment variables neither documents as stable.
- **Keep the `template` branch** — rejected. It is a second distribution path to release and test,
  it assumes a Node project, and it ships configuration the consumer owns.

## Consequences

- Supersedes [ADR 0001](0001-distribution-via-git-url-dependency.md) and
  [ADR 0003](0003-build-dist-at-apply-time.md), retiring v4's merge machinery (`dist-build`,
  `dist-apply`, ownership manifests, base store, three-way resolvers, and the `template` branch).
- Updates are deliberate: no auto-update and no lockfile, only the tag passed to `sync`.
- A consumer's Prettier or ESLint may scan committed bundle files; each code file carries an
  `eslint-disable` header, and any formatter rewrite is overwritten harmlessly on the next `sync`.
- Copilot support rests on documented behaviour not yet tested here: `PostToolUse` tool names and
  whether VS Code's Local harness needs `chat.useClaudeHooks`.
- **Amended (2026-10-30, `pi-host`):** `sync` accepts host flags (`--claude`, `--pi`, combinable,
  defaulting to `--claude`) and rewrites bundle paths at the copy boundary so one source bundle
  serves multiple Hosts. Pi requires no shared file because its Host shim ships as a committed
  extension entry loaded after project trust.
- **Amended (2027-01-01, `google-host`):** `sync` adds `--google` for Google Antigravity under
  `.agents/`. Because Antigravity reads workspace hooks from `.agents/hooks.json`, the shared-file
  exception extends from `.claude/settings.json` alone to any Host whose workspace hooks live in
  one shared JSON file, keeping the same rule: seedling owns only its named entry and aborts before
  writing on invalid JSON.
