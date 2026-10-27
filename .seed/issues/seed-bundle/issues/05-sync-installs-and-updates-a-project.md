---
Title: sync installs and updates a project
Status: ready-for-agent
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

- [ ] Installer tests run `sync` into scratch targets: empty, an existing Node project, a project without `package.json`, a project with its own Skills and hooks, and a project already on v5.
- [ ] After `sync`, the bundle matches seedling's bundle minus `*.test.mjs`, and its version file names the release.
- [ ] The Frozen hook block is present in `.claude/settings.json` and the target's own hook entries survive.
- [ ] Missing consumer paths are created; existing ones, Consumer config included, are left byte-for-byte unchanged.
- [ ] Every path outside the bundle, the rules file, the hook block, and newly created consumer paths is byte-for-byte unchanged.
- [ ] A second `sync` with the same tag changes nothing and reports nothing written.
- [ ] `sync` prints one report line per path written or created.
- [ ] `npm pack --dry-run` lists only the `bin/` entry, the bundle, and `package.json`, and `package.json` defines no lifecycle script.
- [ ] `npm run lint` and `npm run test:scripts` pass.
