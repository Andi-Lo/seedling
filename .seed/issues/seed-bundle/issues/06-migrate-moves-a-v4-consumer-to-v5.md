---
Title: migrate moves a v4 consumer to v5
Status: ready-for-agent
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

- [ ] The test fixture is a v4 consumer produced by running `apply` from the last v4 release tag, `v4.1.1` at the time of writing (not the working tree, whose manifest #01–#05 changed) into a scratch directory, committed as a fixture so it survives the v4 machinery's removal.
- [ ] A dry run prints the full plan and leaves the tree byte-for-byte unchanged.
- [ ] `migrate` refuses to run on an unclean working tree.
- [ ] With `--write`, unedited harness files are deleted and edited ones remain and are reported as Orphaned.
- [ ] A customised `quality-gate-steps.mjs` (with an added typecheck step) becomes a Consumer config holding the consumer's steps and none of seedling's built-in ones.
- [ ] `package.json` loses only unchanged seedling script keys; devDependencies are untouched and listed in the report.
- [ ] `.claude/settings.json` holds the Frozen hook block plus the consumer's own entries, and no v4 hook entry.
- [ ] `.gitignore` loses only seedling's tracker lines.
- [ ] Bundled Skills are removed or orphaned, departing Skills remain and are reported as handed over, and a consumer's own Skill is untouched.
- [ ] The result passes the same checks as a fresh `sync`, `.seedling/` is gone, and a second run changes nothing.
- [ ] `npm run lint` and `npm run test:scripts` pass.
