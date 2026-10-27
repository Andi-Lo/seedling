---
Title: The tracker runs from the Seed bundle
Status: done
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

- [x] Every tracker command runs as `node <bundle>/scripts/seed.mjs <command>` from a scratch git repository and from a worktree, with command-line tests covering each command.
- [x] Seedling's own `seed:*` npm scripts call the bundle's entry point, and no tracker code remains in `.seed/scripts/` or `.seed/ui/`.
- [x] The tracker UI, started from the bundle, serves the invoking repository's own `.seed/` data and loads its libraries from the bundle.
- [x] Session bindings, the gate cache, `INDEX.md`, and the UI data file live under `.seed/.local/`, which ignores itself; `git status` shows none of them.
- [x] The memory log's `union` merge comes from a nested `.seed/.gitattributes`.
- [x] Every code file in the bundle opens with an `eslint-disable` header.
- [x] The v4 manifest and its coverage tests stay green: paths this ticket moves leave the manifest, which #07 deletes.
- [x] `npm run lint` and `npm run test:scripts` pass.

## Built

- `.claude/skills/seed/scripts/seed.mjs` — the one entry point. It maps each command to its module and imports it with `process.argv` rewritten, so every command module keeps its own `main()`. Beside the nine public commands it routes the internal ones the hooks and the gate call: `check-ticket`, `check-ticket-hook`, `session-hook`, `check-structure`, `validate-memory`.
- `scripts/tracker/` holds the shared core (`tracker.mjs`, `ticket.mjs`, `git.mjs`, `local-state.mjs`). Following the "group by sub-concern past the limit" convention, the rest sits in `authoring/` (new-issue, draft), `index/`, `validate/`, `session/`, `start/` and `close/`, with tests beside each module. The structural check stays at zero warnings.
- `scripts/gate/` holds the structural check and its limits, `structure-config.mjs`, which moves here from `.seed/scripts/lib/` because no tracker code may remain there. #02 turns its limits into Consumer config keys. `scripts/memory/` holds state and digest, with the log's writer and validator in `memory/log/`. `scripts/ui/` holds the generator, server and `public/`, plus `vendor/` with marked and prismjs copied from their packages, licences included.
- Lib modules whose old names collided with their command modules were renamed after their concern: `start/claim-refusals.mjs`, `close/close-plan.mjs`, `index/index-markdown.mjs`, `memory/log/log-validation.mjs`.
- Every bundle code file opens with `/* eslint-disable */` in place of the Ownership header. Vendored files get the header too. `eslint.config.js` turns off unused-directive reports for the bundle, because the per-edit `eslint --fix` hook otherwise strips the header.
- Root from the working directory: the UI generator and server resolve the invoking repository through `git rev-parse` and serve `/data.json` from `.seed/.local/`.
- `.seed/.local/` ignores itself: `local-state.mjs`'s `localStatePath` and the session store write its `.gitignore` of `*`, and so does the hook-side gate cache. The ritual fixture no longer writes a root `.gitignore`, so every ritual test covers that self-ignore.
- `.seed/.gitattributes` carries `memory/*.jsonl merge=union`. The root `.gitattributes` and `.gitignore` drop their tracker entries.
- `seed.test.mjs` runs `start`/`close`, `new-issue`, `draft`, `validate`, `index`, `memory-state`/`remember` and `ui` through `seed.mjs`, each from a scratch repository's main worktree and from a linked worktree. The ritual fixture now drives every ritual test through the entry point too.
- Seams into v4 that stay until #02–#07:
  - The hooks, `settings.json`, `launch.json`, the gate steps and the comment-ratio exemptions call the bundle's entry point or path.
  - `scripts/lib/setup.mjs` inlines its `git rev-parse` root lookup, and `skills-contract.mjs` its status list (pinned by `ticket-path-parity.test.mjs`), because both still ship through `apply` and must not import the bundle.
  - The skills mirror leaves `.claude/skills/seed/` alone, since that folder has no source under `skills/`.
- Manifest: the 32 moved copy paths and the `data.json` stub leave the manifest and join `RETIRED`. `.seed/scripts` and `.seed/ui` leave `MONITORED_DIRECTORIES`, and the `seed:*` scripts leave `consumerScripts`, because they call a bundle path `apply` doesn't ship. The consumer test suite walks the bundle's tests instead.
