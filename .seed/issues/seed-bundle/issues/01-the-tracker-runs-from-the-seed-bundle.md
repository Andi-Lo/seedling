---
Title: The tracker runs from the Seed bundle
Status: ready-for-agent
Blocked by: the batch-workflow effort, all of it (ADR 0012), 08
---

## What to build

The tracker moves into the **Seed bundle** and runs from one entry point, `seed.mjs <command>`,
covering `start`, `close`, `new-issue`, `draft`, `validate`, `index`, `ui`, `remember`, and
`memory-state`. Seedling's own repository switches over in the same change: its `seed:*` npm
scripts call the bundle's entry point, and the old tracker locations are gone.

The code moves unbundled and is grouped by feature (tracker, memory, ui) inside the bundle's code
directory, with its tests beside it. Every command resolves the repository root from the working
directory; the tracker UI's generator and server stop deriving it from their own file location.
Every bundle code file opens with an `eslint-disable` header in place of the Ownership header.

Seedling's local state moves into `.seed/.local/`, which carries its own `.gitignore` of `*`:
session bindings, the gate cache, the generated `INDEX.md`, and the UI's data file. The memory
log's `merge=union` attribute moves into a nested `.seed/.gitattributes`. The UI's libraries are
vendored into the bundle, so it needs no `node_modules` at runtime.

See the spec's Seams (seam 2, the bundle's command line) and Placement.

## Acceptance criteria

- [ ] Every tracker command runs as `node <bundle>/scripts/seed.mjs <command>` from a scratch git repository and from a worktree, with command-line tests covering each command.
- [ ] Seedling's own `seed:*` npm scripts call the bundle's entry point, and no tracker code remains in `.seed/scripts/` or `.seed/ui/`.
- [ ] The tracker UI, started from the bundle, serves the invoking repository's own `.seed/` data and loads its libraries from the bundle.
- [ ] Session bindings, the gate cache, `INDEX.md`, and the UI data file live under `.seed/.local/`, which ignores itself; `git status` shows none of them.
- [ ] The memory log's `union` merge comes from a nested `.seed/.gitattributes`.
- [ ] Every code file in the bundle opens with an `eslint-disable` header.
- [ ] The v4 manifest and its coverage tests stay green: paths this ticket moves leave the manifest, which #07 deletes.
- [ ] `npm run lint` and `npm run test:scripts` pass.
