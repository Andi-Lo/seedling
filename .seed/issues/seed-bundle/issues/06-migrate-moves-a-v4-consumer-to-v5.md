---
Title: migrate moves a v4 consumer to v5
Status: done
Blocked by: #05
---

## What to build

`npx -y github:Andi-Lo/seedling#<v5 tag> migrate` moves a v4 consumer to v5 in one step. It runs as
a dry run by default and changes the tree only with `--write`. It refuses an unclean working tree,
so its changes form one reviewable diff, and running it twice is harmless.

From the v4 marker under `.seedling/`, it deletes every harness file whose content still matches
its marker hash (**Removed**) and leaves every edited one in place with a report line
(**Orphaned**). It imports `quality-gate-steps.mjs`, drops the steps that call v4 seedling paths,
writes the remaining steps to **Consumer config**, and deletes the file. It removes seedling's
`package.json` script keys only where the value still equals what v4 wrote, leaves devDependencies
alone, and reports the ones seedling no longer needs. It replaces v4's hook entries in
`.claude/settings.json` with the **Frozen hook block** and keeps the consumer's own. It removes
seedling's tracker lines from `.gitignore` and nothing else. It removes bundled Skills that match
their hash, orphans edited ones, and reports departing Skills as handed over to the consumer. It
moves session and gate-cache files into `.seed/.local/`, runs `sync` for the tag it ships with, and
deletes `.seedling/` last.

Everything `migrate` knows about v4 — script keys and values, hook commands, `.gitignore` lines,
the Skill list — lives in one frozen data table inside the installer, so v6 deletes it in one move.

## Acceptance criteria

- [x] The test fixture is a v4 consumer produced by running `apply` from the last v4 release tag, `v4.1.1` at the time of writing (not the working tree, whose manifest #01–#05 changed) into a scratch directory, committed as a fixture so it survives the v4 machinery's removal.
- [x] A dry run prints the full plan and leaves the tree byte-for-byte unchanged.
- [x] `migrate` refuses to run on an unclean working tree.
- [x] With `--write`, unedited harness files are deleted and edited ones remain and are reported as Orphaned.
- [x] A customised `quality-gate-steps.mjs` (with an added typecheck step) becomes a Consumer config holding the consumer's steps and none of seedling's built-in ones.
- [x] `package.json` loses only unchanged seedling script keys; devDependencies are untouched and listed in the report.
- [x] `.claude/settings.json` holds the Frozen hook block plus the consumer's own entries, and no v4 hook entry.
- [x] `.gitignore` loses only seedling's tracker lines.
- [x] Bundled Skills are removed or orphaned, departing Skills remain and are reported as handed over, and a consumer's own Skill is untouched.
- [x] The result passes the same checks as a fresh `sync`, `.seedling/` is gone, and a second run changes nothing.
- [x] `npm run lint` and `npm run test:scripts` pass.

## Built

- `bin/migrate/migrate.mjs` exports `migrate({ targetDir, write })`, returning `{ report }` with one `{ outcome, path, note }` entry per change. Without `write` it plans and leaves the tree alone; with `write` it throws before changing anything when `git status --porcelain` is not empty or the directory is not a repository. A dry run on a dirty tree adds a `warning` line. A project without `.seedling/version` gets an empty report, which is the second-run result.
  - Harness-class files from the marker are `removed` when their sha256 still equals the marker hash and `orphaned` otherwise. `.claude/rules/seedling.md` is left to `sync`.
  - A Skill is one unit: all its marker files match and it is `removed` (only those files are deleted, so a file the consumer added inside survives); one edited file makes it `orphaned` as a whole. The 13 departing Skills stay and show as `handed-over`. A consumer's own Skill is never in the marker.
  - `package.json` loses only script keys whose value equals what v4.1.1 wrote. `lint`, `format`, and `format:check` stay: they run the project's own tools and name no seedling file. devDependencies are untouched; the report lists the ten v4 added.
  - `.claude/settings.json` loses the hook commands v4 wrote (matched exactly, so a consumer hook under `.claude/hooks/` is safe); `sync` then adds the Frozen hook block. `.gitignore` loses the ten tracker lines and the blank line after each block.
  - `quality-gate-steps.mjs` is imported, and `GATE_STEPS` split: a step is `dropped` when its command names a harness file from the marker or runs a script the migration removes. The rest go to `.seed/config.json` (left alone if it exists), then the file is deleted. Against drafty, which runs its own `ast-grep` hook script as a gate step, this keeps that step and drops the three seedling checks.
  - `.sessions.json`, `.gate-cache.json`, and `issues/INDEX.md` move into `.seed/.local/`. `sync` runs next, its report lines join the report, and `.seedling/` is deleted last.
- `bin/migrate/v4.mjs` is the one frozen data table: marker path, departing Skills, script keys and values, devDependencies, hook commands, `.gitignore` lines, local-state moves. `bin/migrate/` ships only these two files, so v6 deletes the folder.
- `bin/seedling.mjs` routes `seedling migrate [--write]` (installing at the git root) and prints `Nothing to migrate` or the plan plus a dry-run reminder. `formatReport` appends an entry's `note` in parentheses.
- The fixture `bin/migrate/v4.1.1-consumer.tgz` is `apply` from the `v4.1.1` tag (`git archive v4.1.1`, run into an empty project whose `package.json` pins `seedling#v4.1.1`) archived with `tar`; `.gitattributes` marks `*.tgz` binary. Tests extract it, `git init`, and commit, so the tree starts clean.
- `migrate --write` ran on the real drafty checkout (branch `seedling-v-5`, uncommitted): the bundle, hook block, Consumer config (five of drafty's own steps, three seedling checks dropped), and `.claude/rules/seedling.md` landed, `.seedling/` is gone, a second run prints `Nothing to migrate`, and the bundle's `PreToolUse` guard and Stop gate run there. The report flagged what migrate cannot fix: drafty's own hooks (`gate-if-changed.mjs`, `glossary-warn.mjs`, `ast-grep-architecture-scan.mjs`) and `scripts/release.mjs` import v4 modules the migration removes, so those fail with `ERR_MODULE_NOT_FOUND` until the project rewrites them.
- Beyond the plan, the report carries `review` lines for: edited `package.json` scripts that stay, devDependencies, edited consumer-owned `comment-ratio-config.mjs` / `setup-steps.mjs`, local-state files whose target exists, and consumer code (plus a test-file count) that names a removed v4 module. An existing `.seed/config.json` keeps `quality-gate-steps.mjs` in place as `orphaned`. Gate steps match removed scripts as whole `npm run <key>` words. Marker paths outside the project are ignored. `settings.json` keeps its indentation and `.gitignore` its final newline.
- Left alone, out of the spec: `scripts/setup-steps.mjs` and `.claude/hooks/lib/comment-ratio-config.mjs` (consumer-owned settings that now have a home in Consumer config), and root `.gitattributes`.
