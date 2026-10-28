---
Title: sync installs and updates a project
Status: done
Blocked by: #02, #04
---

## What to build

`npx -y github:Andi-Lo/seedling#<tag> sync` installs or updates seedling in any repository, Node or
not. It lives in the installer at seedling's repository root, beside the `bin/` entry, and is never
copied into a project.

`sync` deletes the project's existing **Seed bundle** and writes the new one without its
`*.test.mjs` files, plus a version file naming the release. It writes `.claude/rules/seedling.md`
from the instruction source. It replaces seedling's entries in `.claude/settings.json` — found by
their command prefix — with the **Frozen hook block** and keeps every other entry. It creates the
missing consumer paths once — `.seed/issues/`, `.seed/memory/`, **Consumer config** with an empty
step list, `.seed/.local/` with its `.gitignore`, the nested `.seed/.gitattributes`, `CONTEXT.md`,
`docs/adr/` — and never writes them again. It writes nothing else, and it reports every path it
wrote or created. Running it twice with the same tag changes nothing.

Seedling's `package.json` whitelists only the `bin/` entry and the bundle, has no lifecycle
script, and takes its version from the release, so a git install builds nothing. Running `sync`
inside seedling's own repository skips copying the bundle onto itself and still writes the rules
file and the hook block.

See the spec's seam 1 (the installer against a scratch target directory).

## Divergence from the spec

The spec has `sync` also write `.github/instructions/seedling.instructions.md` for GitHub Copilot.
Copilot is out of scope for this effort (decided 2026-10-27, after the spec was written): `sync`
writes the Claude Code files only.

## Acceptance criteria

- [x] Installer tests run `sync` into scratch targets: empty, an existing Node project, a project without `package.json`, a project with its own Skills and hooks, and a project already on v5.
- [x] After `sync`, the bundle matches seedling's bundle minus `*.test.mjs`, and its version file names the release.
- [x] The Frozen hook block is present in `.claude/settings.json` and the target's own hook entries survive.
- [x] Missing consumer paths are created; existing ones, Consumer config included, are left byte-for-byte unchanged.
- [x] Every path outside the bundle, the rules file, the hook block, and newly created consumer paths is byte-for-byte unchanged.
- [x] A second `sync` with the same tag changes nothing and reports nothing written.
- [x] `sync` prints one report line per path written or created.
- [x] `npm pack --dry-run` lists only the `bin/` entry, the bundle, and `package.json`, and `package.json` defines no lifecycle script.
- [x] `npm run lint` and `npm run test:scripts` pass.

## Built

- `bin/sync.mjs` is the installer: `sync({ sourceRoot, targetDir })` returns one `{ outcome, path }` entry per path `wrote`, `created`, or `removed`; `formatReport` prints them, or `Already up to date.` when the list is empty.
  - The bundle is replaced wholesale minus `*.test.mjs` (and `.DS_Store`), writing only files whose content differs, so a second run with the same tag writes nothing. Stale bundle files are removed. `VERSION` arrives with the bundle.
  - `.claude/rules/seedling.md` renders from the bundle's instruction source through `renderClaudeRules`.
  - The Frozen hook block leads each event's entries in `.claude/settings.json`. Seedling's entries are found by the `node "${CLAUDE_PROJECT_DIR:-.}/.claude/skills/seed/scripts/seed.mjs" hook ` prefix and replaced; every other key and entry stays. Entries without a `hooks` array stay as they are. A `settings.json` that is not valid JSON, or whose `hooks` has the wrong shape, stops the sync before any write. Timeouts (600, 600, 300) match seedling's own settings, which a parity test checks.
  - Consumer paths are created only while missing: `.gitkeep` in `.seed/issues/`, `.seed/memory/` and `docs/adr/` (written only when the directory is missing), `.seed/config.json` with an empty step list, `.seed/.local/.gitignore`, `.seed/.gitattributes`, and a `CONTEXT.md` stub.
  - Inside seedling's own repository (the source and target bundle resolve to one directory) the bundle copy is skipped; the rules file and hook block are still written.
- `bin/seedling.mjs` dispatches `sync` first and installs at the git root of the working directory, or the working directory outside git. v4's body moved to `bin/apply.mjs` unchanged and loads only when present, so a packed install answers anything but `sync` with a usage line. `readme-heading-parity.test.mjs` reads `bin/apply.mjs`.
- `package.json` gains `files` (`bin/seedling.mjs`, `bin/sync.mjs`, the bundle, no tests) and `version` `5.0.0`; a test keeps it equal to the bundle's `VERSION`. The release script still only tags, so a release bumps both by hand until #07. `test:scripts` and `test:scripts:own` include `bin/*.test.mjs`.
- `bin/sync.test.mjs` covers the five target shapes, idempotence, update and stale-file removal, consumer-path preservation, the report, the self-sync skip, and `npm pack --dry-run`. A run from an unpacked `npm pack` tarball into a fresh git repository installed the bundle and answered a `PreToolUse` hook.
- Copilot's instruction file is not written (see the divergence note).
